using AwesomeAssertions;
using PKHeX.Core;
using PKHeX.Facade.Tests.Base;

namespace PKHeX.Facade.Tests;

public class CrystalPokedexTests
{
    [Theory]
    [InlineData(Species.Pichu, Species.Pichu, 0)]
    [InlineData(Species.Pikachu, Species.Pichu, 1)]
    [InlineData(Species.Raichu, Species.Pichu, 2)]
    [InlineData(Species.Tyrogue, Species.Tyrogue, 0)]
    [InlineData(Species.Hitmonlee, Species.Tyrogue, 1)]
    [InlineData(Species.Hitmonchan, Species.Tyrogue, 1)]
    [InlineData(Species.Hitmontop, Species.Tyrogue, 1)]
    [InlineData(Species.Celebi, Species.Celebi, 0)]
    public void EvolutionInfoUsesCrystalFamilies(Species species, Species family, int stage)
    {
        var pokedex = SaveFilePath.Load(SaveFilePath.Crystal).CrystalPokedex;
        pokedex.EvolutionInfo(species).Should().Be(((int)family, stage));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(252)]
    public void EvolutionInfoRejectsSpeciesOutsideCrystal(int species)
    {
        var pokedex = SaveFilePath.Load(SaveFilePath.Crystal).CrystalPokedex;
        var getInfo = () => pokedex.EvolutionInfo((Species)species);
        getInfo.Should().Throw<ArgumentOutOfRangeException>();
    }
}
