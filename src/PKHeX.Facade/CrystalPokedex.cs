using PKHeX.Core;
using PKHeX.Facade.Extensions;
using PKHeX.Facade.Pokemons;
using PKHeX.Facade.Repositories;

namespace PKHeX.Facade;

public class CrystalPokedex(Game game)
{
    public bool Available => game.Format is null && game.SaveFile is SAV2 { Version: GameVersion.C };

    public IEnumerable<(SpeciesDefinition Species, bool Seen, bool Caught)> Entries()
    {
        if (!Available) return [];
        return game.SpeciesRepository.AllGameSpecies
            .Where(s => s.Id is >= 1 and <= 251)
            .OrderBy(s => s.Id)
            .Select(s => (s, game.SaveFile.GetSeen((ushort)s.Id), game.SaveFile.GetCaught((ushort)s.Id)))
            .ToArray();
    }

    public (int Family, int Stage) EvolutionInfo(Species species)
    {
        if ((int)species is < 1 or > 251) throw new ArgumentOutOfRangeException(nameof(species));
        var preEvolutions = EvolutionTree.Evolves2.Reverse.GetPreEvolutions((ushort)species, 0).ToArray();
        return (preEvolutions.Length == 0 ? (int)species : preEvolutions[0].Species, preEvolutions.Length);
    }

    public Pokemon? FindLegal(Species species) => FindMatch(species)?.Pokemon;

    public CrystalPokedexMatch? FindMatch(Species species)
    {
        if (!Available || (int)species is < 1 or > 251) return null;
        game.Require(Capability.Encounters);
        game.Require(Capability.Legality);

        var versions = game.PokemonRepository.EncounterVersions()
            .OrderByDescending(v => v.Version == GameVersion.C);
        var encounters = versions.SelectMany(v => game.PokemonRepository.FindEncounter(v.Version, species))
            .Concat(game.PokemonRepository.FindEvents(species));
        foreach (var encounter in encounters)
        {
            if (encounter.Data.IsEgg) continue;
            var pokemon = encounter.ConvertToPokemon();
            var startLevel = pokemon.Level;
            if (encounter.Species != species)
            {
                var gb = (GBPKM)pokemon.Pkm;
                var language = gb.GuessedLanguage(game.SaveFile.Language);
                pokemon.Species = game.SpeciesRepository.Get(species);
                gb.SetNotNicknamed(language);
            }
            for (var level = startLevel; level <= 100; level++)
            {
                pokemon.Pkm.CurrentLevel = (byte)level;
                var analysis = pokemon.Legality();
                if (!analysis.Valid) continue;
                var origin = analysis.EncounterOriginal;
                var chain = SaveRules.Under(game.SaveFile, () => EvolutionChain.GetOriginChain(
                    pokemon.Pkm,
                    new EvolutionOrigin(pokemon.Pkm.Species, origin.Context, origin.Generation, origin.LevelMin, pokemon.Pkm.CurrentLevel),
                    origin.Species));
                if (chain.Length == 0 || chain[^1].Species != origin.Species) continue;
                var steps = Enumerable.Range(1, chain.Length - 1).Reverse()
                    .Select(index => $"{game.SpeciesRepository.Get((Species)chain[index].Species).Name} to {game.SpeciesRepository.Get((Species)chain[index - 1].Species).Name}: {EvolutionMethodName(chain[index - 1].Method)}")
                    .ToArray();
                return new CrystalPokedexMatch(pokemon, new Encounter(origin, game), steps);
            }
        }
        return null;
    }

    public IReadOnlyList<int> LegalTimes(Pokemon pokemon)
    {
        if (!Available || pokemon.Game != game || pokemon.Pkm is not PK2 { CaughtData: not 0 })
            return [];
        var encounter = pokemon.Legality().EncounterOriginal;
        return Enumerable.Range(0, 4).Where(time =>
        {
            var copy = pokemon.Clone();
            ((PK2)copy.Pkm).MetTimeOfDay = time;
            var analysis = copy.Legality();
            var origin = analysis.EncounterOriginal;
            return analysis.Valid && origin.Species == encounter.Species && origin.Form == encounter.Form
                && origin.Version == encounter.Version && origin.Location == encounter.Location
                && origin.IsEgg == encounter.IsEgg && origin.LongName == encounter.LongName;
        }).ToArray();
    }

    public int? TimeOf(Pokemon pokemon) =>
        Available && pokemon.Game == game && pokemon.Pkm is PK2 { CaughtData: not 0 } caught
            ? caught.MetTimeOfDay : null;

    public Pokemon? WithTime(Pokemon pokemon, int time)
    {
        if (!LegalTimes(pokemon).Contains(time)) return null;
        var copy = pokemon.Clone();
        ((PK2)copy.Pkm).MetTimeOfDay = time;
        return copy;
    }

    private static string EvolutionMethodName(EvolutionType method) => method switch
    {
        EvolutionType.Trade => "trade",
        EvolutionType.TradeHeldItem => "trade while holding an item",
        EvolutionType.LevelUp => "level up",
        EvolutionType.UseItem => "use an evolution item",
        EvolutionType.LevelUpFriendship => "level up with high friendship",
        EvolutionType.LevelUpFriendshipMorning => "level up with high friendship during the day",
        EvolutionType.LevelUpFriendshipNight => "level up with high friendship at night",
        _ => method.ToString(),
    };
}

public sealed class CrystalPokedexMatch(Pokemon pokemon, Encounter origin, IReadOnlyList<string> evolutionSteps)
{
    public Pokemon Pokemon { get; } = pokemon;
    public Encounter Origin { get; } = origin;
    public IReadOnlyList<string> EvolutionSteps { get; } = evolutionSteps;
    public bool ViaTimeCapsule => Origin.Data.Generation == 1;
}
