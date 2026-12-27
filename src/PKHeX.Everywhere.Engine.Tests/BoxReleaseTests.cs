using AwesomeAssertions;
using PKHeX.Core;
using PKHeX.Everywhere.Engine.Dtos;
using PKHeX.Facade;
using PKHeX.Facade.Tests.Base;
using static PKHeX.Everywhere.Engine.Tests.EngineCalls;
using static PKHeX.Everywhere.Engine.Tests.EngineResults;

namespace PKHeX.Everywhere.Engine.Tests;

public class BoxReleaseTests
{
    [Theory]
    [InlineData("none", false)]
    [InlineData("box", true)]
    [InlineData("party", true)]
    [InlineData("daycare", true)]
    public void CrystalClearsCaughtOnlyWhenNoOtherCopyRemains(string other, bool caught)
    {
        var save = new SAV2(LanguageID.English, GameVersion.C);
        var mew = new PK2 { Species = (ushort)Species.Mew, CurrentLevel = 5 };
        save.SetBoxSlotAtIndex(mew, 0);
        save.SetBoxSlotAtIndex(new PK2 { Species = (ushort)Species.Pikachu, CurrentLevel = 5 }, 1);
        if (other == "box") save.SetBoxSlotAtIndex(mew.Clone(), 2);
        save.SetPartySlotAtIndex(other == "party" ? mew.Clone() : new PK2 { Species = (ushort)Species.Pikachu, CurrentLevel = 5 }, 0);
        if (other == "daycare")
        {
            mew.WriteEncryptedDataStored(save.GetDaycareSlot(0).Span);
            save.SetDaycareOccupied(0, true);
        }
        save.SetSeen((ushort)Species.Mew, true);
        save.SetCaught((ushort)Species.Mew, true);
        var session = new Session();
        session.Load(new Game(save), "crystal.sav");
        var at = PokemonHandle.InBox(0, 0);
        var id = Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>();
        var changes = new List<string[]>();
        session.Changed += changes.Add;

        Value(Dispatch(session, "box.release", Args(at, id)));

        save.GetBoxSlotAtIndex(0).Species.Should().Be(0);
        save.GetBoxSlotAtIndex(1).Species.Should().Be((ushort)Species.Pikachu);
        save.GetSeen((ushort)Species.Mew).Should().BeTrue();
        save.GetCaught((ushort)Species.Mew).Should().Be(caught);
        changes.Should().Contain(topics => topics.Contains(Topics.Box));

        var reloaded = Game.LoadFrom(session.Game!.ToByteArray(), "crystal.sav");
        reloaded.SaveFile.BoxData.Count(p => p.Species == (ushort)Species.Mew).Should().Be(other == "box" ? 1 : 0);
        reloaded.SaveFile.BoxData.Count(p => p.Species == (ushort)Species.Pikachu).Should().Be(1);
        reloaded.SaveFile.GetSeen((ushort)Species.Mew).Should().BeTrue();
        reloaded.SaveFile.GetCaught((ushort)Species.Mew).Should().Be(caught);
    }

    [Fact]
    public void StaleIdCannotReleaseAReplacementOrClearTheOpenDraft()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var (at, _) = FirstBoxPokemon(session.Game!)!.Value;
        var id = Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>();
        Value(Dispatch(session, "pokemon.edit", Args(at)));

        Error(Dispatch(session, "box.release", Args(at, "stale-id"))).Should().Be("not-found");
        Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>().Should().Be(id);
        Value(Dispatch(session, "pokemon.get", Args(PokemonHandle.Draft())));

        Value(Dispatch(session, "box.release", Args(at, id)));
        Error(Dispatch(session, "pokemon.get", Args(PokemonHandle.Draft()))).Should().Be("no-draft");
    }

    [Fact]
    public void PartyMembersCannotBeReleasedThroughABoxHandle()
    {
        var session = Loaded(SaveFilePath.LetsGoPikachu);
        var (at, _) = BoxSlotOfPartyMember(session.Game!, 0);
        var id = Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>();

        Error(Dispatch(session, "box.release", Args(at, id))).Should().Be("not-found");
        Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>().Should().Be(id);
    }

    [Theory]
    [InlineData(GameVersion.COLO)]
    [InlineData(GameVersion.XD)]
    public void ShadowPokemonCannotBeReleased(GameVersion version)
    {
        var session = new Session();
        session.Load(GameFixture.WithShadowPokemon(version), "shadow.sav");
        var at = PokemonHandle.InBox(0, 0);
        var id = Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>();

        Error(Dispatch(session, "box.release", Args(at, id))).Should().Be("not-found");
        Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>().Should().Be(id);
    }

    [Fact]
    public void ReleasingOutsideCrystalKeepsItsPokedexRecord()
    {
        var session = Loaded(SaveFilePath.Emerald);
        var (at, index) = FirstBoxPokemon(session.Game!)!.Value;
        var species = session.Game!.Trainer.PokemonBox.All[index].Pkm.Species;
        session.Game.SaveFile.SetCaught(species, true);
        var id = Value(Dispatch(session, "pokemon.get", Args(at)))!["id"]!.GetValue<string>();

        Value(Dispatch(session, "box.release", Args(at, id)));

        var reloaded = Game.LoadFrom(session.Game.ToByteArray(), "emerald.sav");
        reloaded.SaveFile.GetCaught(species).Should().BeTrue();
    }
}
