import { CSSProperties, useEffect, useRef } from 'react';
import Avatar from 'boring-avatars';
import { Player, RelayTeamState, Room, TeamName } from '../types';
import { playDingSound } from '../services/audio';
import { getAvatarColors } from '../utils/colors';
import { TEAM_COLORS } from '../utils/gameModes';
import { Language } from '../utils/translations';

const TURN_SECONDS = 15;

interface RelayTurnBannerProps {
  room: Room;
  team: RelayTeamState;
  teamName: TeamName;
  playerId: string;
  remaining: number;
  language: Language;
}

/** Says whose move it is, how long is left and who follows. Alerts the player when the turn reaches them. */
export function RelayTurnBanner({ room, team, teamName, playerId, remaining, language }: RelayTurnBannerProps) {
  const isTr = language === 'TR';
  const finished = team.hasSolved || team.attemptsCount >= room.maxGuesses;
  const isMyTurn = !finished && team.currentTurnPlayerId === playerId;
  // Same order the server uses: roster order, skipping players who cannot move.
  const order = team.players
    .map(id => room.players[id])
    .filter((p): p is Player => Boolean(p) && !p.isDisconnected && !p.isSpectator);
  const currentIndex = order.findIndex(p => p.id === team.currentTurnPlayerId);
  const current = order[currentIndex];
  const next = order.length > 1 && currentIndex >= 0 ? order[(currentIndex + 1) % order.length] : undefined;
  const seconds = Math.min(TURN_SECONDS, remaining);

  const wasMyTurn = useRef(false);
  useEffect(() => {
    if (isMyTurn && !wasMyTurn.current) {
      playDingSound();
      navigator.vibrate?.(200);
    }
    wasMyTurn.current = isMyTurn;
  }, [isMyTurn]);

  // Visible from another browser tab as well.
  useEffect(() => {
    if (!isMyTurn) return;
    const previous = document.title;
    document.title = (isTr ? 'Sıra sende!' : 'Your turn!') + ' · CoWordle';
    return () => { document.title = previous; };
  }, [isMyTurn, isTr]);

  const headline = team.hasSolved ? (isTr ? 'Takımın kelimeyi buldu!' : 'Your team solved it!')
    : finished ? (isTr ? 'Tahmin hakkınız bitti' : 'No guesses left')
      : isMyTurn ? (isTr ? 'Sıra sende!' : 'Your turn!')
        : (isTr ? `${current?.nickname ?? 'Takım arkadaşın'} oynuyor` : `${current?.nickname ?? 'Your teammate'} is playing`);
  const detail = finished ? (isTr ? 'Diğer takımlar bekleniyor' : 'Waiting for the other teams')
    : isMyTurn ? (isTr ? 'Tahminini yaz ve Enter’a bas' : 'Type your guess and press Enter')
      : next?.id === playerId ? (isTr ? 'Sonraki sensin, hazır ol' : 'You are next, get ready')
        : next ? (isTr ? `Sonraki: ${next.nickname}` : `Next: ${next.nickname}`) : '';

  return <div className={`turn-banner ${isMyTurn ? 'is-my-turn' : ''} ${!finished && seconds <= 5 ? 'is-urgent' : ''}`}
    data-testid="turn-banner" style={{ '--team': TEAM_COLORS[teamName] } as CSSProperties}>
    <div className="turn-banner-main">
      {!finished && current && <Avatar size={40} name={current.nickname} variant="beam" colors={getAvatarColors(current.color)} />}
      <div className="turn-banner-text">
        <strong role="status">{headline}</strong>
        <span>{detail}</span>
      </div>
      {!finished && <span className="turn-banner-time">{seconds}<small>{isTr ? 'sn' : 's'}</small></span>}
    </div>
    {!finished && <div className="turn-banner-track" aria-hidden="true">
      <div style={{ transform: `scaleX(${seconds / TURN_SECONDS})` }} />
    </div>}
  </div>;
}
