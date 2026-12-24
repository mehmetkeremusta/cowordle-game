import Avatar from 'boring-avatars';
import { Users } from 'lucide-react';
import { getAvatarColors } from '../utils/colors';
import { ScoreEntry, TEAM_NAMES } from '../utils/gameModes';
import { TeamName } from '../types';

/** Score rows are players or whole teams; a team gets its colour instead of a random face. */
export function EntryAvatar({ entry, size }: { entry: Pick<ScoreEntry, 'id' | 'nickname' | 'color'>; size: number }) {
  if (!TEAM_NAMES.includes(entry.id as TeamName)) {
    return <Avatar size={size} name={entry.nickname} variant="beam" colors={getAvatarColors(entry.color)} />;
  }
  return <span className="team-emblem" style={{ width: size, height: size, backgroundColor: entry.color }}>
    <Users size={Math.round(size * 0.55)} aria-hidden="true" />
  </span>;
}
