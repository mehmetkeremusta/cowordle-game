import { CSSProperties } from 'react';
import Avatar from 'boring-avatars';
import { Player, Room, TeamName } from '../types';
import { getAvatarColors } from '../utils/colors';
import { TEAM_COLORS, TEAM_NAMES, teamLabel } from '../utils/gameModes';
import { Language } from '../utils/translations';

/** Live relay teams. The viewer's own board is already in the centre, so only rival boards are repeated here. */
export function RelayTeams({ room, myTeam, language }: { room: Room; myTeam?: TeamName; language: Language }) {
  const isTr = language === 'TR';
  const teams = room.teams;
  if (!teams) return null;
  const names = TEAM_NAMES.filter(name => teams[name]?.players.length > 0)
    .sort((a, b) => Number(b === myTeam) - Number(a === myTeam));

  return <div className="relay-teams">
    {names.map(name => {
      const team = teams[name];
      const finished = team.hasSolved || team.attemptsCount >= room.maxGuesses;
      const roster = team.players.map(id => room.players[id]).filter((p): p is Player => Boolean(p));
      return <section key={name} className={`team-card ${name === myTeam ? 'is-mine' : ''}`} style={{ '--team': TEAM_COLORS[name] } as CSSProperties}>
        <header className="team-card-head">
          <h4>{teamLabel(name, language)}</h4>
          <span className="team-count">
            {team.hasSolved ? (isTr ? 'Buldu' : 'Solved') : finished ? (isTr ? 'Hakkı bitti' : 'Out') : `${team.attemptsCount}/${room.maxGuesses}`}
          </span>
        </header>
        <div className="relay-team-body">
          {name !== myTeam && <div className="relay-mini-board" aria-hidden="true">
            {team.board.map((row, rowIndex) => <div key={rowIndex}>
              {row.map((color, index) => <i key={index} className={`mini-${color}`} />)}
            </div>)}
          </div>}
          <ul className="team-roster">
            {roster.map(p => {
              const playing = !finished && team.currentTurnPlayerId === p.id;
              return <li key={p.id} className={`${playing ? 'is-playing' : ''} ${p.isDisconnected ? 'is-offline' : ''}`}>
                <Avatar size={26} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
                <span className="team-member-name" title={p.nickname}>{p.nickname}</span>
                {playing && <span className="team-playing">{isTr ? 'Oynuyor' : 'Playing'}</span>}
              </li>;
            })}
          </ul>
        </div>
      </section>;
    })}
  </div>;
}
