using AwesomeAssertions;
using PKHeX.Core;
using PKHeX.Facade.Extensions;
using PKHeX.Facade.Repositories;
using PKHeX.Facade.Tests.Base;

namespace PKHeX.Facade.Tests;

public class PokemonRepositoryTests
{
    [Theory]
    [InlineData(SaveFilePath.Crystal, GameVersion.C, Species.Onix)]
    [InlineData(SaveFilePath.Crystal, GameVersion.RD, Species.MrMime)]
    [InlineData(SaveFilePath.Emerald, GameVersion.E, Species.Seedot)]
    public void ListsLegalInGameTrades(string saveFile, GameVersion version, Species species)
    {
        var game = SaveFilePath.Load(saveFile);
        var encounters = game.PokemonRepository.FindEncounter(version, species).ToArray();
        var trade = encounters.First(encounter => encounter.Species == species && encounter.Data.LongName == "In-game Trade");
        trade.IsInGameTrade.Should().BeTrue();
        if (species == Species.Onix) encounters.Should().Contain(encounter => !encounter.IsInGameTrade);
        trade.ConvertToPokemon().LegalityReport().Valid.Should().BeTrue();
    }

    [Theory]
    [SupportedSaveFiles(Except = [SaveFilePath.Unbound, SaveFilePath.Unbound21, SaveFilePath.RadicalRed, SaveFilePath.Imperium, SaveFilePath.HeartAndSoul])] // the hacks don't support Encounters
    public void ShouldEncounterPokemons(string saveFile)
    {
        var game = SaveFilePath.Load(saveFile);
        var encounters = game.PokemonRepository.FindEncounter(game.GameVersionApproximation.Version, Species.Abra).ToList();
        encounters.Should().NotBeEmpty();
    }

    [Theory]
    [InlineData(GameVersion.E, GameVersion.E)]
    [InlineData(GameVersion.COLO, GameVersion.CXD)]
    [InlineData(GameVersion.XD, GameVersion.CXD)]
    [InlineData(GameVersion.RSBOX, GameVersion.E)]
    [InlineData(GameVersion.Stadium, GameVersion.RD)]
    [InlineData(GameVersion.StadiumJ, GameVersion.RD)]
    [InlineData(GameVersion.Stadium2, GameVersion.C)]
    public void DefaultEncounterVersion_IsOneOfTheEncounterVersions(GameVersion save, GameVersion expected)
    {
        var repository = Game.EmptyOf(GameVersionRepository.Instance.Get(save)).PokemonRepository;

        repository.DefaultEncounterVersion().Version.Should().Be(expected);
        repository.EncounterVersions().Should().Contain(repository.DefaultEncounterVersion());
    }
}
