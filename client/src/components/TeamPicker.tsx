import { CSSProperties } from 'react';
import Avatar from 'boring-avatars';
import { ArrowRightLeft, Check, Crown } from 'lucide-react';
import toast from 'react-hot-toast';
import { Player, Room, TeamName } from '../types';
import { socket } from '../services/socket';
import { getAvatarColors } from '../utils/colors';
import { TEAM_NAMES, TEAM_COLORS, teamLabel } from '../utils/gameModes';
import { Language } from '../utils/translations';

interface TeamPickerProps {
  room: Room;
  player: Player;
  language: Language;
  onTransferHost: (target: Player) => void;
}

/** Team-mode lobby roster: every player appears exactly once, inside their team. */
export function TeamPicker({ room, player, language, onTransferHost }: TeamPickerProps) {
  const isTr = language === 'TR';
  const members = Object.values(room.players);
  const me = room.players[player.id];
  const change = (playerId: string, team: TeamName) => {
    socket.emit('change_team', { roomId: room.id, playerId, team }, (res: { success: boolean; error?: string }) => {
      if (!res.success) toast.error(res.error ?? (isTr ? 'Takım değiştirilemedi.' : 'Team change failed.'));
    });
  };

  return <div className="team-picker">
    {TEAM_NAMES.map(name => {
      const roster = members.filter(p => p.team === name);
      const isMine = me?.team === name;
      return <section key={name} className={`team-card ${isMine ? 'is-mine' : ''}`} style={{ '--team': TEAM_COLORS[name] } as CSSProperties}>
        <header className="team-card-head">
          <h4>{teamLabel(name, language)}</h4>
          <span className="team-count">{roster.length}</span>
        </header>
        <ul className="team-roster">
          {roster.map(p => <li key={p.id} className={p.isDisconnected ? 'is-offline' : ''}>
            <Avatar size={30} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
            <span className="team-member-name" title={p.nickname}>
              {p.nickname}{p.id === player.id && <small>{isTr ? 'Sen' : 'You'}</small>}
            </span>
            {p.isHost
              ? <Crown size={16} color="var(--color-present)" role="img" aria-label={isTr ? 'Oda kurucusu' : 'Host'} />
              : p.isReady
                ? <span className="team-ready"><Check size={14} aria-hidden="true" />{isTr ? 'Hazır' : 'Ready'}</span>
                : <span className="team-waiting">{isTr ? 'Bekliyor' : 'Waiting'}</span>}
            {me?.isHost && p.id !== player.id && <span className="team-host-tools">
              <label title={isTr ? 'Takımını değiştir' : 'Change team'}>
                <ArrowRightLeft size={15} aria-hidden="true" />
                <select aria-label={(isTr ? 'Takım: ' : 'Team: ') + p.nickname} value={p.team}
                  onChange={event => change(p.id, event.target.value as TeamName)}>
                  {TEAM_NAMES.map(team => <option key={team} value={team}>{teamLabel(team, language)}</option>)}
                </select>
              </label>
              {!p.isDisconnected && <button type="button" onClick={() => onTransferHost(p)}
                title={isTr ? `Hostluğu ${p.nickname} oyuncusuna devret` : `Transfer host to ${p.nickname}`}
                aria-label={isTr ? `Hostluğu ${p.nickname} oyuncusuna devret` : `Transfer host to ${p.nickname}`}>
                <Crown size={15} aria-hidden="true" />
              </button>}
            </span>}
          </li>)}
          {roster.length === 0 && <li className="team-empty">{isTr ? 'Henüz kimse yok' : 'No one yet'}</li>}
        </ul>
        {isMine
          ? <div className="team-current"><Check size={16} aria-hidden="true" />{isTr ? 'Bu takımdasın' : 'Your team'}</div>
          : <button type="button" className="team-join" onClick={() => change(player.id, name)}>{isTr ? 'Katıl' : 'Join'}</button>}
      </section>;
    })}
  </div>;
}
