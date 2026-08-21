import { Player, Room } from '../models/types';

type PersistedPlayer = Omit<Player, 'disconnectTimeout'>;
type PersistedRoom = Omit<Room, 'players'> & {
  players: Array<[string, PersistedPlayer]>;
};

function stripRuntimeState(player: Player): PersistedPlayer {
  const { disconnectTimeout: _disconnectTimeout, ...persistedPlayer } = player;
  return persistedPlayer;
}

export function encodeRoom(room: Room): string {
  const persistedRoom: PersistedRoom = {
    ...room,
    players: Array.from(room.players.entries()).map(([id, player]) => [
      id,
      stripRuntimeState(player),
    ]),
  };

  return JSON.stringify(persistedRoom);
}

export function decodeRoom(data: string): Room {
  const parsed = JSON.parse(data) as Omit<PersistedRoom, 'players'> & {
    players?: PersistedRoom['players'] | Record<string, PersistedPlayer>;
  };

  const playerEntries = Array.isArray(parsed.players)
    ? parsed.players
    : Object.entries(parsed.players ?? {});

  return {
    ...parsed,
    players: new Map(playerEntries),
  } as Room;
}
