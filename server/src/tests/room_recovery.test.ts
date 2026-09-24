import { RoomManager } from '../sockets/RoomManager';
import { Player, Room } from '../models/types';
import { RedisRoomStorage } from '../storage/RedisRoomStorage';

const saved = new Map<string, string>();
const storage = {
  saveRoom: async (id: string, value: string) => { saved.set(id, value); },
  deleteRoom: async (id: string) => { saved.delete(id); },
  getAllRooms: async (): Promise<Room[]> => [...saved.values()].map(value => {
    const parsed = JSON.parse(value) as Omit<Room, 'players'> & { players: Array<[string, Player]> };
    return { ...parsed, players: new Map(parsed.players) };
  }),
} as unknown as RedisRoomStorage;

const run = async () => {
  const before = new RoomManager(storage);
  const { room, player } = before.createRoom('Host', 'old-socket', false, 'TR');
  await new Promise(resolve => setImmediate(resolve));
  if (!saved.has(room.id)) throw new Error('Created room was not persisted');

  const after = new RoomManager(storage);
  await after.restoreRooms();
  const resumed = after.resumeRoom(room.id, player.sessionToken, 'new-socket');
  if (resumed.player?.id !== 'new-socket' || resumed.room?.players.has('old-socket')) {
    throw new Error('Persisted player could not resume after restart');
  }
  if (after.resumeRoom(room.id, 'invalid-token', 'attacker').player) {
    throw new Error('Invalid token resumed a player');
  }
  console.log('Room persistence and restart recovery passed.');
};

void run().then(() => process.exit(0)).catch(error => {
  console.error(error);
  process.exit(1);
});
