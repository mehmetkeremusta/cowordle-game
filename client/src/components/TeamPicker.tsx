import { Player, Room, TeamName } from '../types';
import { socket } from '../services/socket';
import { TEAM_NAMES, TEAM_COLORS, teamLabel } from '../utils/gameModes';
import { Language } from '../utils/translations';
import toast from 'react-hot-toast';

export function TeamPicker({ room, player, language }: { room: Room; player: Player; language: Language }) {
  const members = Object.values(room.players);
  const isHost = room.players[player.id]?.isHost;
  const change = (playerId: string, team: TeamName) => {
    socket.emit('change_team', { roomId: room.id, playerId, team }, (res: { success: boolean; error?: string }) => {
      if (!res.success) toast.error(res.error ?? 'Team change failed.');
    });
  };
  return <div className="team-picker">
    {TEAM_NAMES.map(name => <section key={name} style={{ border: '1px solid ' + TEAM_COLORS[name], borderRadius: 8, padding: 12 }}>
      <h4 style={{ color: TEAM_COLORS[name], margin: '0 0 10px' }}>{teamLabel(name, language)}</h4>
      {members.filter(p => p.team === name).map(p => <div key={p.id} style={{ marginBottom: 10 }}>
        <span style={{ display: 'block', overflowWrap: 'anywhere', color: p.color }}>{p.nickname}</span>
        {(isHost || player.id === p.id) && <select aria-label={(language === 'TR' ? 'Takım: ' : 'Team: ') + p.nickname}
          value={p.team} onChange={event => change(p.id, event.target.value as TeamName)} style={{ maxWidth: '100%' }}>
          {TEAM_NAMES.map(team => <option key={team} value={team}>{teamLabel(team, language)}</option>)}
        </select>}
      </div>)}
      <button type="button" className="btn btn-secondary" disabled={room.players[player.id]?.team === name}
        onClick={() => change(player.id, name)}>{language === 'TR' ? 'Katıl' : 'Join'}</button>
    </section>)}
  </div>;
}
