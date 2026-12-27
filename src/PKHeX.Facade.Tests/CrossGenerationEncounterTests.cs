using AwesomeAssertions;
using PKHeX.Core;
using PKHeX.Facade.Extensions;
using PKHeX.Facade.Tests.Base;

namespace PKHeX.Facade.Tests;

[Collection(nameof(TransferTests))]
public class CrossGenerationEncounterTests
{
    [Fact]
    public void CrystalListsFirstGenerationVersionsAlongsideItsOwn()
    {
        var versions = SaveFilePath.Load(SaveFilePath.Crystal).PokemonRepository.EncounterVersions()
            .Select(version => version.Version);

        versions.Should().Contain([GameVersion.RD, GameVersion.GN, GameVersion.YW, GameVersion.C]);
        versions.Should().NotContain(GameVersion.BU);
        SaveFilePath.Load(SaveFilePath.Crystal).PokemonRepository.EncounterVersions()
            .Single(version => version.Version == GameVersion.GN).Name.Should().Contain("Blue");
    }

    [Fact]
    public void KoreanGoldDoesNotOfferTimeCapsuleEncounters()
    {
        var game = new Game(new SAV2(LanguageID.Korean, GameVersion.GD));

        game.PokemonRepository.EncounterVersions().Select(version => version.Version.Generation).Should().NotContain((byte)1);
        game.PokemonRepository.FindEncounter(GameVersion.RD, Species.Mewtwo).Should().BeEmpty();
    }

    [Fact]
    public void JapaneseCrystalIncludesJapaneseBlue()
    {
        var game = new Game(new SAV2(LanguageID.Japanese, GameVersion.C));

        game.PokemonRepository.EncounterVersions().Select(version => version.Version).Should().Contain(GameVersion.BU);
        game.PokemonRepository.FindEncounter(GameVersion.BU, Species.Mewtwo)
            .Should().Contain(encounter => encounter.Species == Species.Mewtwo);
    }

    [Theory]
    [InlineData(GameVersion.GD)]
    [InlineData(GameVersion.SI)]
    public void InternationalGoldAndSilverAlsoOfferTimeCapsuleEncounters(GameVersion version)
    {
        var game = new Game(new SAV2(LanguageID.English, version));

        game.PokemonRepository.EncounterVersions().Select(entry => entry.Version).Should().Contain(GameVersion.RD);
    }

    [Theory]
    [InlineData(GameVersion.GN)]
    [InlineData(GameVersion.YW)]
    public void CrystalCanFindEncountersFromOtherFirstGenerationGames(GameVersion version)
    {
        var game = SaveFilePath.Load(SaveFilePath.Crystal);
        var encounter = game.PokemonRepository.FindEncounter(version, Species.Mewtwo)
            .First(result => result.Species == Species.Mewtwo);

        encounter.ConvertToPokemon().LegalityReport().Valid.Should().BeTrue();
    }

    [Theory]
    [InlineData(Species.Articuno)]
    [InlineData(Species.Zapdos)]
    [InlineData(Species.Moltres)]
    [InlineData(Species.Mewtwo)]
    [InlineData(Species.Mew)]
    public void CrystalCanFindAndGenerateLegalFirstGenerationEncounters(Species species)
    {
        var game = SaveFilePath.Load(SaveFilePath.Crystal);
        var encounters = game.PokemonRepository.FindEncounter(GameVersion.RD, species)
            .Where(encounter => encounter.Species == species && encounter.Data.Generation == 1)
            .ToList();

        encounters.Should().NotBeEmpty();
        foreach (var encounter in encounters)
        {
            var pokemon = encounter.ConvertToPokemon();
            pokemon.Pkm.Should().BeOfType<PK2>();
            pokemon.LegalityReport().Valid.Should().BeTrue(
                $"{species} from {encounter.Data.LongName} should be legal in Crystal");
            if (encounter.Data.Location != 0)
                encounter.Location.Name.Should().Be(GameInfo.GetLocationName(false, encounter.Data.Location, 1, 1, encounter.Data.Version));
        }
    }
}
