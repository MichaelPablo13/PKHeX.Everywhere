using AwesomeAssertions;
using PKHeX.Core;
using PKHeX.Everywhere.Engine.Dtos;
using PKHeX.Facade;
using PKHeX.Facade.Tests.Base;
using static PKHeX.Everywhere.Engine.Tests.EngineCalls;
using static PKHeX.Everywhere.Engine.Tests.EngineResults;

namespace PKHeX.Everywhere.Engine.Tests;

[Collection(nameof(SaveFormats))]
public class PokedexHandlerTests
{
    [Fact]
    public void ListsCrystalSpeciesWithTheSavesOwnFlags()
    {
        var session = Loaded(SaveFilePath.Crystal);
        Value(Dispatch(session, "game.get", "[]"))!["version"]!.GetValue<string>().Should().Be("Crystal");
        session.Game!.SaveFile.SetSeen((ushort)Species.Mewtwo, true);
        session.Game.SaveFile.SetCaught((ushort)Species.Mewtwo, false);

        var entries = Value(Dispatch(session, "pokedex.list", "[]"))!.AsArray();

        entries.Should().HaveCount(251);
        var mewtwo = entries.Single(row => row!["id"]!.GetValue<int>() == (int)Species.Mewtwo)!;
        mewtwo["seen"]!.GetValue<bool>().Should().BeTrue();
        mewtwo["caught"]!.GetValue<bool>().Should().BeFalse();
    }

    [Fact]
    public void ListsCrystalEvolutionFamiliesAndStages()
    {
        var entries = Value(Dispatch(Loaded(SaveFilePath.Crystal), "pokedex.list", "[]"))!.AsArray();
        void Check(Species species, Species family, int stage)
        {
            var entry = entries.Single(row => row!["id"]!.GetValue<int>() == (int)species)!;
            entry["evolutionFamily"]!.GetValue<int>().Should().Be((int)family);
            entry["evolutionStage"]!.GetValue<int>().Should().Be(stage);
        }

        Check(Species.Pichu, Species.Pichu, 0);
        Check(Species.Pikachu, Species.Pichu, 1);
        Check(Species.Raichu, Species.Pichu, 2);
        Check(Species.Eevee, Species.Eevee, 0);
        Check(Species.Vaporeon, Species.Eevee, 1);
        Check(Species.Espeon, Species.Eevee, 1);
        Check(Species.Zubat, Species.Zubat, 0);
        Check(Species.Golbat, Species.Zubat, 1);
        Check(Species.Crobat, Species.Zubat, 2);
    }

    [Theory]
    [InlineData(Species.Articuno)]
    [InlineData(Species.Zapdos)]
    [InlineData(Species.Moltres)]
    [InlineData(Species.Mewtwo)]
    [InlineData(Species.Mew)]
    [InlineData(Species.Bulbasaur)]
    [InlineData(Species.Cyndaquil)]
    [InlineData(Species.Celebi)]
    [InlineData(Species.Pidgeotto)]
    [InlineData(Species.Golem)]
    [InlineData(Species.Tyranitar)]
    public void AddsARequestedSpeciesLegallyAndRecordsItAsCaught(Species species)
    {
        var session = Loaded(SaveFilePath.Crystal);
        var game = session.Game!;
        game.SaveFile.SetCaught((ushort)species, false);
        var slot = game.SaveFile.NextOpenBoxSlot();

        var added = Value(Dispatch(session, "pokedex.add", Args((int)species)))!;
        var details = Value(Dispatch(session, "pokemon.details", $"[{added["at"]!.ToJsonString()}]"))!;
        details["legality"]!["valid"]!.GetValue<bool>().Should().BeTrue(details["legality"]!.ToJsonString());

        var loaded = Game.LoadFrom(game.ToByteArray(), "crystal.sav");
        var pokemon = loaded.SaveFile.GetBoxSlotAtIndex(slot);
        pokemon.Species.Should().Be((ushort)species);
        loaded.SaveFile.GetCaught((ushort)species).Should().BeTrue();
        var reloaded = new Session();
        reloaded.Load(loaded, "crystal.sav");
        var reloadedDetails = Value(Dispatch(reloaded, "pokemon.details", $"[{added["at"]!.ToJsonString()}]"))!;
        reloadedDetails["legality"]!["valid"]!.GetValue<bool>().Should().BeTrue(reloadedDetails["legality"]!.ToJsonString());
        ParseSettings.InitFromSaveFileData(loaded.SaveFile);
        try { new LegalityAnalysis(pokemon).Valid.Should().BeTrue(); }
        finally
        {
            ParseSettings.ClearActiveTrainer();
            ParseSettings.AllowEraCartGB = false;
            ParseSettings.AllowEraCartGBA = true;
            ParseSettings.AllowEraSwitchGBA = false;
        }
    }

    [Fact]
    public void RejectsOtherGamesAndInvalidSpecies()
    {
        Error(Dispatch(Loaded(SaveFilePath.Emerald), "pokedex.list", "[]")).Should().Be("not-supported");
        Error(Dispatch(Loaded(SaveFilePath.Crystal), "pokedex.add", Args(252))).Should().Be("bad-arguments");
    }

    [Fact]
    public void StillRejectsAnInvalidCelebi()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var slot = session.Game!.SaveFile.NextOpenBoxSlot();
        var added = Value(Dispatch(session, "pokedex.add", Args((int)Species.Celebi)))!;
        var pokemon = (PK2)session.Game.Trainer.PokemonBox.All[slot].Pkm;
        pokemon.Species = (ushort)Species.Bulbasaur;

        var details = Value(Dispatch(session, "pokemon.details", $"[{added["at"]!.ToJsonString()}]"))!;

        details["legality"]!["valid"]!.GetValue<bool>().Should().BeFalse();
    }

    [Theory]
    [InlineData(Species.Pidgeotto)]
    [InlineData(Species.Golem)]
    public void PreviewShowsALegalPathAndAddsThePreviewedPokemon(Species species)
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var slot = save.NextOpenBoxSlot();
        var before = save.GetBoxSlotAtIndex(slot).Species;
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)species)))!;
        var token = preview["token"]!.GetValue<string>();
        var candidate = session.PokedexCandidate!.Match.Pokemon.Pkm.Clone();

        before.Should().Be(0);
        save.GetBoxSlotAtIndex(slot).Species.Should().Be(0);
        preview["pokemon"]!["speciesId"]!.GetValue<int>().Should().Be((int)species);
        if (species == Species.Golem)
        {
            preview["origin"]!["evolutionSteps"]!.AsArray().Should().NotBeEmpty();
            preview["origin"]!["evolutionSteps"]!.ToJsonString().Should().Contain("trade");
        }

        var added = Value(Dispatch(session, "pokedex.addPreview", Args(token, null!)))!;
        var saved = save.GetBoxSlotAtIndex(slot);
        saved.Species.Should().Be(candidate.Species);
        saved.EXP.Should().Be(candidate.EXP);
        saved.Nickname.Should().Be(candidate.Nickname);
        var details = Value(Dispatch(session, "pokemon.details", $"[{added["at"]!.ToJsonString()}]"))!;
        details["legality"]!["valid"]!.GetValue<bool>().Should().BeTrue(details["legality"]!.ToJsonString());
        Error(Dispatch(session, "pokedex.addPreview", Args(token, null!))).Should().Be("not-found");
    }

    [Theory]
    [InlineData(Species.Golem)]
    [InlineData(Species.Pidgeotto)]
    [InlineData(Species.Alakazam)]
    [InlineData(Species.Ivysaur)]
    public void EvolvedPreviewAndSavedDraftUseTheSelectedSpeciesName(Species species)
    {
        var session = Loaded(SaveFilePath.Crystal);
        var game = session.Game!;
        var slot = game.SaveFile.NextOpenBoxSlot();
        var expected = SpeciesName.GetSpeciesNameGeneration((ushort)species, (int)LanguageID.English, 2);
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)species)))!;
        preview["pokemon"]!["speciesId"]!.GetValue<int>().Should().Be((int)species);
        preview["pokemon"]!["nickname"]!.GetValue<string>().Should().Be(expected);

        Value(Dispatch(session, "pokedex.editPreview", Args(preview["token"]!.GetValue<string>(), null!)));
        var draft = Value(Dispatch(session, "pokemon.details", Args(PokemonHandle.Draft())))!;
        draft["species"]!.GetValue<int>().Should().Be((int)species);
        draft["nickname"]!.GetValue<string>().Should().Be(expected);
        draft["legality"]!["valid"]!.GetValue<bool>().Should().BeTrue(draft["legality"]!.ToJsonString());

        Value(Dispatch(session, "pokemon.addToBox", "[]"));
        var saved = Game.LoadFrom(game.ToByteArray(), "crystal.sav").SaveFile.GetBoxSlotAtIndex(slot);
        saved.Species.Should().Be((ushort)species);
        saved.Nickname.Should().Be(expected);
    }

    [Theory]
    [InlineData(LanguageID.Japanese)]
    [InlineData(LanguageID.German)]
    public void EvolvedPreviewUsesTheDefaultNameForItsLanguage(LanguageID language)
    {
        var session = new Session();
        session.Load(new Game(new SAV2(language, GameVersion.C)), "crystal.sav");

        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Ivysaur)))!;
        var pokemon = (GBPKM)session.PokedexCandidate!.Match.Pokemon.Pkm;

        preview["pokemon"]!["nickname"]!.GetValue<string>().Should().Be(
            SpeciesName.GetSpeciesNameGeneration((ushort)Species.Ivysaur, pokemon.GuessedLanguage((int)language), 2));
        pokemon.IsNicknamed.Should().BeFalse();
    }

    [Fact]
    public void InvalidTimeAndExpiredPreviewDoNotWriteToTheBox()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var slot = session.Game!.SaveFile.NextOpenBoxSlot();
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Pidgey)))!;
        var token = preview["token"]!.GetValue<string>();
        Error(Dispatch(session, "pokedex.addPreview", Args(token, 9))).Should().Be("bad-arguments");
        session.Game.SaveFile.NextOpenBoxSlot().Should().Be(slot);

        Value(Dispatch(session, "pokedex.preview", Args((int)Species.Mewtwo)));
        Error(Dispatch(session, "pokedex.addPreview", Args(token, null!))).Should().Be("not-found");
        session.Game.SaveFile.NextOpenBoxSlot().Should().Be(slot);
    }

    [Fact]
    public void PreviewOpensAnEditableDraftBeforeAddingToTheBox()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var slot = save.NextOpenBoxSlot();
        var seen = save.GetSeen((ushort)Species.Mew);
        var caught = save.GetCaught((ushort)Species.Mew);
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Mew)))!;
        var token = preview["token"]!.GetValue<string>();
        var changes = new List<string[]>();
        session.Changed += changes.Add;

        Value(Dispatch(session, "pokedex.editPreview", Args(token, null!)));
        Value(Dispatch(session, "pokemon.setLevel", Args(PokemonHandle.Draft(), 50)));
        save.GetBoxSlotAtIndex(slot).Species.Should().Be(0);
        save.GetSeen((ushort)Species.Mew).Should().Be(seen);
        save.GetCaught((ushort)Species.Mew).Should().Be(caught);
        changes.Should().NotContain(topics => topics.Contains(Topics.Box));
        Error(Dispatch(session, "pokedex.editPreview", Args(token, null!))).Should().Be("not-found");

        var added = Value(Dispatch(session, "pokemon.addToBox", "[]"))!;
        var details = Value(Dispatch(session, "pokemon.details", Args(added["at"]!)))!;
        details["species"]!.GetValue<int>().Should().Be((int)Species.Mew);
        details["level"]!.GetValue<int>().Should().Be(50);
        save.GetBoxSlotAtIndex(slot).Species.Should().Be((ushort)Species.Mew);
    }

    [Fact]
    public void InvalidPreviewDoesNotReplaceAnExistingDraft()
    {
        var session = Loaded(SaveFilePath.Crystal);
        Value(Dispatch(session, "pokemon.edit", Args(PokemonHandle.Party(0))));
        var before = Value(Dispatch(session, "pokemon.get", Args(PokemonHandle.Draft())))!.ToJsonString();
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Pidgey)))!;

        Error(Dispatch(session, "pokedex.editPreview", Args(preview["token"]!.GetValue<string>(), 9))).Should().Be("bad-arguments");

        Value(Dispatch(session, "pokemon.get", Args(PokemonHandle.Draft())))!.ToJsonString().Should().Be(before);
    }

    [Fact]
    public void FullBoxDoesNotPreventEditingAPreviewOrDiscardItsDraft()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Mew)))!;
        var filler = save.BoxData.First(p => p.Species != 0);
        for (var index = 0; index < save.BoxCount * save.BoxSlotCount; index++)
            save.SetBoxSlotAtIndex(filler.Clone(), index);

        Value(Dispatch(session, "pokedex.editPreview", Args(preview["token"]!.GetValue<string>(), null!)));
        Value(Dispatch(session, "pokemon.setLevel", Args(PokemonHandle.Draft(), 50)));
        Error(Dispatch(session, "pokemon.addToBox", "[]")).Should().Be("box-full");

        Value(Dispatch(session, "pokemon.get", Args(PokemonHandle.Draft())))!["level"]!.GetValue<int>().Should().Be(50);
        for (var index = 0; index < save.BoxCount * save.BoxSlotCount; index++)
            save.GetBoxSlotAtIndex(index).Species.Should().Be(filler.Species);
    }

    [Fact]
    public void AListedMetTimeRemainsLegalAfterAdding()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var slot = session.Game!.SaveFile.NextOpenBoxSlot();
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Pidgey)))!;
        var times = preview["legalTimes"]!.AsArray();
        var originalTime = preview["timeOfDay"]!.GetValue<int>();
        times.Select(value => value!.GetValue<int>()).Should().Contain(value => value != originalTime);
        var time = times.Select(value => value!.GetValue<int>()).First(value => value != originalTime);

        var added = Value(Dispatch(session, "pokedex.addPreview", Args(preview["token"]!.GetValue<string>(), time)))!;

        ((PK2)session.Game.SaveFile.GetBoxSlotAtIndex(slot)).MetTimeOfDay.Should().Be(time);
        var details = Value(Dispatch(session, "pokemon.details", $"[{added["at"]!.ToJsonString()}]"))!;
        details["legality"]!["valid"]!.GetValue<bool>().Should().BeTrue(details["legality"]!.ToJsonString());
    }

    [Fact]
    public void DoesNotOverwriteAFullBox()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var pokemon = save.BoxData.First(p => p.Species != 0);
        for (var index = 0; index < save.BoxCount * save.BoxSlotCount; index++)
            save.SetBoxSlotAtIndex(pokemon.Clone(), index);
        save.SetCaught((ushort)Species.Mewtwo, false);

        Error(Dispatch(session, "pokedex.add", Args((int)Species.Mewtwo))).Should().Be("box-full");
        save.GetCaught((ushort)Species.Mewtwo).Should().BeFalse();
    }

    [Fact]
    public void PreviewAdditionUsesSpaceInAnotherBox()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var filler = save.BoxData.First(p => p.Species != 0);
        for (var index = 0; index < save.BoxSlotCount; index++)
            save.SetBoxSlotAtIndex(filler.Clone(), index);
        var slot = save.NextOpenBoxSlot();
        slot.Should().BeGreaterThanOrEqualTo(save.BoxSlotCount);
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Mew)))!;

        Value(Dispatch(session, "pokedex.addPreview", Args(preview["token"]!.GetValue<string>(), null!)));

        save.GetBoxSlotAtIndex(slot).Species.Should().Be((ushort)Species.Mew);
        for (var index = 0; index < save.BoxSlotCount; index++)
            save.GetBoxSlotAtIndex(index).Species.Should().Be(filler.Species);
    }

    [Fact]
    public void PreviewAdditionDoesNotOverwriteFullBoxes()
    {
        var session = Loaded(SaveFilePath.Crystal);
        var save = session.Game!.SaveFile;
        var preview = Value(Dispatch(session, "pokedex.preview", Args((int)Species.Mew)))!;
        var filler = save.BoxData.First(p => p.Species != 0);
        for (var index = 0; index < save.BoxCount * save.BoxSlotCount; index++)
            save.SetBoxSlotAtIndex(filler.Clone(), index);

        Error(Dispatch(session, "pokedex.addPreview", Args(preview["token"]!.GetValue<string>(), null!))).Should().Be("box-full");
        for (var index = 0; index < save.BoxCount * save.BoxSlotCount; index++)
            save.GetBoxSlotAtIndex(index).Species.Should().Be(filler.Species);
    }
}
