using PKHeX.Core;
using PKHeX.Everywhere.Engine.Dtos;
using PKHeX.Facade;
using PKHeX.Facade.Extensions;
using Pokemon = PKHeX.Facade.Pokemons.Pokemon;

namespace PKHeX.Everywhere.Engine.Handlers;

public static class PokedexHandlers
{
    /// <summary>Lists Crystal's species and the save's seen and caught flags. Fails with <c>not-supported</c> for other saves.</summary>
    [Query("pokedex.list", Topics.Game, Topics.Box, Topics.Party)]
    public static PokedexEntry[] List(Game game)
    {
        RequireCrystal(game);
        return game.CrystalPokedex.Entries()
            .Select(entry =>
            {
                var (family, stage) = game.CrystalPokedex.EvolutionInfo((Species)entry.Species.Id);
                return new PokedexEntry(entry.Species.Id, entry.Species.Name, entry.Seen, entry.Caught, family, stage);
            })
            .ToArray();
    }

    /// <summary>
    /// Adds a legal Pokémon from an encounter and possible evolution to the first empty box slot.
    /// Fails with <c>not-found</c> if no legal path is found, or <c>box-full</c> if there is no empty slot.
    /// </summary>
    /// <param name="species">The National Pokédex number of a Crystal species.</param>
    [Command("pokedex.add", Topics.Box)]
    public static AddedPokemon Add(Session session, Game game, int species)
    {
        RequireCrystal(game);
        if (species is < 1 or > 251)
            throw new EngineException(ErrorCodes.BadArguments, "That species is not in Crystal's Pokédex.");
        var pokemon = game.CrystalPokedex.FindLegal((Species)species)
            ?? throw new EngineException(ErrorCodes.NotFound, "No legal encounter and evolution path was found for this species.");
        return BoxHandlers.AddToBox(session, game, pokemon, PokemonAddSource.Encounter);
    }

    /// <summary>
    /// Prepares a legal Pokémon without adding it to the save. Includes a possible encounter and evolution path.
    /// A later preview, load or close invalidates the returned token. Fails with <c>not-found</c> when no legal path is found.
    /// </summary>
    /// <param name="species">The National Pokédex number of a Crystal species.</param>
    [Query("pokedex.preview", Topics.Game, Topics.Trainer)]
    public static PokedexPreview Preview(Session session, Game game, int species)
    {
        RequireCrystal(game);
        session.PokedexCandidate = null;
        if (species is < 1 or > 251)
            throw new EngineException(ErrorCodes.BadArguments, "That species is not in Crystal's Pokédex.");
        var match = game.CrystalPokedex.FindMatch((Species)species)
            ?? throw new EngineException(ErrorCodes.NotFound, "No legal encounter and evolution path was found for this species.");
        var token = Guid.NewGuid().ToString("N");
        session.PokedexCandidate = new Session.PokedexCandidateState(token, match);
        return new PokedexPreview(token, match.Pokemon.ToPreview(),
            new PokedexOrigin(game.SpeciesRepository.Get(match.Origin.Species).Name, match.Origin.Version.Name,
                match.Origin.Location.Name, match.Origin.Data.LongName, match.EvolutionSteps.ToArray(), match.ViaTimeCapsule),
            game.CrystalPokedex.TimeOf(match.Pokemon), game.CrystalPokedex.LegalTimes(match.Pokemon).ToArray());
    }

    /// <summary>
    /// Adds the Pokémon from the latest preview to the first empty box slot.
    /// Fails with <c>not-found</c> for an expired token, <c>bad-arguments</c> for an invalid met time, or <c>box-full</c> when there is no space.
    /// </summary>
    /// <param name="token">The token returned by <c>pokedex.preview</c>.</param>
    /// <param name="timeOfDay">A value from the preview's <c>legalTimes</c>, or null to keep its original time.</param>
    [Command("pokedex.addPreview", Topics.Box)]
    public static AddedPokemon AddPreview(Session session, Game game, string token, int? timeOfDay = null)
    {
        var pokemon = PreparedPreview(session, game, token, timeOfDay);
        var added = BoxHandlers.AddToBox(session, game, pokemon, PokemonAddSource.Encounter);
        session.PokedexCandidate = null;
        return added;
    }

    /// <summary>
    /// Opens the latest preview as an editable draft without adding it to the save.
    /// A later draft replaces it. Use <c>pokemon.addToBox</c> to save it.
    /// Fails with <c>not-found</c> for an expired token or <c>bad-arguments</c> for an invalid met time.
    /// </summary>
    /// <param name="token">The token returned by <c>pokedex.preview</c>.</param>
    /// <param name="timeOfDay">A value from the preview's <c>legalTimes</c>, or null to keep its original time.</param>
    [Command("pokedex.editPreview", Topics.Draft)]
    public static void EditPreview(Session session, Game game, string token, int? timeOfDay = null)
    {
        var pokemon = PreparedPreview(session, game, token, timeOfDay);
        session.Draft = new Draft(pokemon, null);
        session.PokedexCandidate = null;
    }

    private static Pokemon PreparedPreview(Session session, Game game, string token, int? timeOfDay)
    {
        RequireCrystal(game);
        if (session.PokedexCandidate is not { } candidate || candidate.Token != token)
            throw new EngineException(ErrorCodes.NotFound, "That preview has expired. Preview the Pokémon again.");
        var pokemon = timeOfDay is { } time
            ? game.CrystalPokedex.WithTime(candidate.Match.Pokemon, time)
                ?? throw new EngineException(ErrorCodes.BadArguments, "That met time is not valid for this encounter.")
            : candidate.Match.Pokemon.Clone();
        if (!pokemon.Legality().Valid)
            throw new EngineException(ErrorCodes.BadArguments, "The preview is no longer legal.");
        return pokemon;
    }

    private static void RequireCrystal(Game game)
    {
        if (!game.CrystalPokedex.Available)
            throw new EngineException(ErrorCodes.NotSupported, "The Pokédex page currently supports Crystal saves.");
    }
}
