namespace PKHeX.Everywhere.Engine.Dtos;

/// <summary>A Crystal Pokédex entry and its status in the loaded save.</summary>
/// <param name="Id">The National Pokédex number.</param>
/// <param name="Name">The species name.</param>
/// <param name="Seen">Whether the save records the species as seen.</param>
/// <param name="Caught">Whether the save records the species as caught.</param>
/// <param name="EvolutionFamily">National Pokédex number of the first species in the Crystal evolution family.</param>
/// <param name="EvolutionStage">Number of evolution steps from the family's first species.</param>
public record PokedexEntry(int Id, string Name, bool Seen, bool Caught, int EvolutionFamily, int EvolutionStage);

/// <summary>A possible origin for a Pokémon prepared by <c>pokedex.preview</c>.</summary>
/// <param name="Species">The species that was encountered.</param>
/// <param name="Version">A game in which the encounter can occur.</param>
/// <param name="Location">The encounter location, if known.</param>
/// <param name="Encounter">The encounter type.</param>
/// <param name="EvolutionSteps">Possible evolution steps after the encounter.</param>
/// <param name="ViaTimeCapsule">The possible origin is a Generation 1 game, requiring the Time Capsule to reach Crystal.</param>
public record PokedexOrigin(string Species, string Version, string Location, string Encounter, string[] EvolutionSteps, bool ViaTimeCapsule);

/// <summary>A Pokémon prepared for review before adding it to a Crystal box.</summary>
/// <param name="Token">Identifies this preview. A later preview or save load invalidates it.</param>
/// <param name="Pokemon">The Pokémon that will be added.</param>
/// <param name="Origin">A possible encounter and evolution path.</param>
/// <param name="TimeOfDay">Stored met time: 0 for none, 1 for morning, 2 for day, 3 for night, or null when no met data is stored.</param>
/// <param name="LegalTimes">Met times that pass legality checks for the same species, game and location.</param>
public record PokedexPreview(string Token, PokemonPreview Pokemon, PokedexOrigin Origin, int? TimeOfDay, int[] LegalTimes);
