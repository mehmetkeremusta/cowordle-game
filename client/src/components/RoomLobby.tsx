import { trackShare } from '../services/analytics';
import React, { useEffect, useState } from 'react';
import { socket } from '../services/socket';
import {
  Users, Play, LogOut, Crown, Palette, Hash, ShieldCheck, Timer,
  SlidersHorizontal, ChevronDown, Check, MessageSquare,
} from 'lucide-react';
import Avatar from 'boring-avatars';
import { getAvatarColors } from '../utils/colors';
import { Difficulty, GameMode, Room, Player } from '../types';
import { translations, Language } from '../utils/translations';
import toast from 'react-hot-toast';
import { TeamPicker } from './TeamPicker';
import { ChatBox } from './ChatBox';
import { GAME_MODES, MODE_LABELS } from '../utils/gameModes';

interface RoomLobbyProps {
  room: Room;
  player: Player;
  onLeaveRoom: () => void;
  onGameStart: () => void;
}

export const RoomLobby: React.FC<RoomLobbyProps> = ({ room: initialRoom, player, onLeaveRoom, onGameStart }) => {
  const [room, setRoom] = useState<Room>(initialRoom);
  const uiLanguage = (localStorage.getItem('wordle_language') as Language) || 'TR';
  const t = translations[uiLanguage] || translations['TR'];
  const isTr = uiLanguage === 'TR';

  const [showSettings, setShowSettings] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [draftMode, setDraftMode] = useState<GameMode>(initialRoom.gameMode);
  const [draftLanguage, setDraftLanguage] = useState<'TR' | 'EN'>(initialRoom.language);
  const [draftDuration, setDraftDuration] = useState<number>(initialRoom.roundDuration);
  const [draftGuesses, setDraftGuesses] = useState<number>(initialRoom.maxGuesses);
  const [draftHardMode, setDraftHardMode] = useState<boolean>(Boolean(initialRoom.isHardMode));
  const [draftDifficulty, setDraftDifficulty] = useState<Difficulty>(initialRoom.difficulty ?? 'NORMAL');
  const [draftTeamPlay, setDraftTeamPlay] = useState<boolean>(Boolean(initialRoom.isTeamPlay));
  const [draftChatEnabled, setDraftChatEnabled] = useState<boolean>(Boolean(initialRoom.chatEnabled));

  useEffect(() => { setRoom(initialRoom); }, [initialRoom]);

  useEffect(() => {
    const onRoomUpdated = (updatedRoom: Room) => {
      setRoom(updatedRoom);
    };

    const onGameStarted = () => {
      onGameStart();
    };

    socket.on('room_updated', onRoomUpdated);
    socket.on('game_started', onGameStarted);

    return () => {
      socket.off('room_updated', onRoomUpdated);
      socket.off('game_started', onGameStarted);
    };
  }, [onGameStart]);

  const syncDraftFromRoom = () => {
    setDraftMode(room.gameMode);
    setDraftLanguage(room.language);
    setDraftDuration(room.roundDuration);
    setDraftGuesses(room.maxGuesses);
    setDraftHardMode(Boolean(room.isHardMode));
    setDraftDifficulty(room.difficulty ?? 'NORMAL');
    setDraftTeamPlay(Boolean(room.isTeamPlay));
    setDraftChatEnabled(Boolean(room.chatEnabled));
  };

  const handleToggleSettings = () => {
    if (!showSettings) syncDraftFromRoom();
    setShowSettings(current => !current);
  };

  const handleSaveSettings = () => {
    setIsSavingSettings(true);
    socket.timeout(8000).emit('update_room_settings', {
      roomId: room.id,
      gameMode: draftMode,
      language: draftLanguage,
      roundDuration: draftDuration,
      maxGuesses: draftMode === 'DUEL' ? 6 : draftGuesses,
      isHardMode: draftDifficulty === 'HARDCORE' ? false : draftHardMode,
      difficulty: draftDifficulty,
      isTeamPlay: draftMode === 'CLASSIC' && draftTeamPlay,
      chatEnabled: draftChatEnabled,
    }, (timeoutErr: Error | null, res?: { success: boolean; error?: string }) => {
      setIsSavingSettings(false);
      if (timeoutErr || !res) {
        toast.error(isTr ? 'Sunucuya ulaşılamadı.' : 'Server timed out.');
        return;
      }
      if (res.success) {
        setShowSettings(false);
        toast.success(isTr ? 'Oda ayarları güncellendi!' : 'Room settings updated!');
      } else {
        toast.error(res.error ?? (isTr ? 'Ayarlar güncellenemedi.' : 'Could not update settings.'));
      }
    });
  };

  const handleToggleReady = () => {
    socket.emit('toggle_ready', { roomId: room.id }, (res: { success: boolean; error?: string }) => {
      if (!res.success && res.error) toast.error(res.error);
    });
  };

  const handleTransferHost = (target: Player) => {
    socket.emit('transfer_host', { roomId: room.id, targetPlayerId: target.id }, (res: { success: boolean; error?: string }) => {
      if (res.success) {
        setShowSettings(false);
        toast.success(isTr ? `Hostluk ${target.nickname} oyuncusuna devredildi.` : `Host transferred to ${target.nickname}.`);
      } else {
        toast.error(res.error ?? (isTr ? 'Host devredilemedi.' : 'Could not transfer host.'));
      }
    });
  };

  const handleStartGame = () => {
    socket.emit('start_game', room.id, (res: { success: boolean; error?: string }) => {
      if (!res.success) toast.error(res.error ?? 'Game could not start.');
    });
  };

  const handleLeave = () => {
    socket.emit('leave_room', room.id);
    onLeaveRoom();
  };

  const players: Player[] = Object.values(room.players || {});
  const currentPlayer = players.find((p: Player) => p.id === player.id);
  const isHost = Boolean(currentPlayer?.isHost);
  const guests = players.filter(p => !p.isHost && !p.isDisconnected);
  const readyGuestsCount = guests.filter(p => p.isReady).length;
  const allGuestsReady = guests.length > 0 && readyGuestsCount === guests.length;
  const isTeamRoom = Boolean(room.isTeamPlay) || room.gameMode === 'RELAY_RACE';
  const hasUnreadyGuests = guests.length > 0 && !allGuestsReady;

  return (
    <div
      className="glass-card room-lobby-container"
      style={{ width: '100%', maxWidth: '600px', minWidth: 0, boxSizing: 'border-box', padding: '32px', margin: '0 auto', textAlign: 'center' }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', marginBottom: '16px', gap: '12px' }}>
        <div style={{ textAlign: 'left', flex: '1 1 200px', minWidth: 0 }}>
          <h2 style={{ fontSize: '1.8rem', margin: 0, wordBreak: 'break-word' }}>{t.roomPrefix} {room.id}</h2>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '6px' }}>
            <span className="badge badge-info">{room.isPublic ? t.publicBadge : t.privateBadge}</span>
            <span className="badge badge-info">{MODE_LABELS[uiLanguage][room.gameMode]}</span>
            <span className="badge" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>{room.language}</span>
            <span className="badge" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}><Timer size={13} aria-hidden="true" /> {room.roundDuration === 86400 ? '∞' : room.roundDuration} {t.seconds}</span>
            <span className="badge" style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
              <Hash size={13} aria-hidden="true" /> {room.maxGuesses} {isTr ? 'tahmin' : 'guesses'}
            </span>
            {room.isHardMode && <span className="badge badge-warning"><ShieldCheck size={13} aria-hidden="true" /> {isTr ? 'Zor' : 'Hard'}</span>}
            {room.difficulty === 'HARDCORE' && <span className="badge badge-danger">Hardcore</span>}
            {room.chatEnabled && <span className="badge badge-info"><MessageSquare size={12} aria-hidden="true" /> {isTr ? 'Sohbet' : 'Chat'}</span>}
          </div>
        </div>
        <button type="button" className="btn btn-secondary" onClick={handleLeave} style={{ padding: '8px 12px', flexShrink: 0 }}>
          <LogOut size={18} aria-hidden="true" />
          <span>{t.leave}</span>
        </button>
      </div>

      <div style={{ marginBottom: '18px', padding: '10px 12px', backgroundColor: 'var(--bg-secondary)', borderRadius: '8px', border: '1px dashed var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', minWidth: 0, maxWidth: '100%', boxSizing: 'border-box', overflow: 'hidden' }}>
        <span style={{ flex: 1, minWidth: 0, textAlign: 'left', fontSize: '0.86rem', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {window.location.origin}/?room={room.id}
        </span>
        <button type="button" className="btn" style={{ padding: '6px 12px', fontSize: '0.85rem', flexShrink: 0 }} onClick={() => {
          const url = `${window.location.origin}/?room=${room.id}`;
          navigator.clipboard?.writeText(url)
            .then(() => {
              toast.success(isTr ? 'Davet linki kopyalandı!' : 'Invite link copied!');
              trackShare('invite_link');
            })
            .catch(() => {
              toast.error(isTr ? 'Link kopyalanamadı.' : 'Could not copy link.');
            });
        }}>{isTr ? 'Kopyala' : 'Copy'}</button>
      </div>

      {isHost && !room.isDaily && (
        <div style={{ marginBottom: '20px', textAlign: 'left' }}>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleToggleSettings}
            aria-expanded={showSettings}
            aria-controls="lobby-room-settings"
            style={{ width: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <SlidersHorizontal size={17} aria-hidden="true" />
              {isTr ? 'Oda ayarlarını düzenle' : 'Edit room settings'}
            </span>
            <ChevronDown size={17} aria-hidden="true" style={{ transform: showSettings ? 'rotate(180deg)' : 'none', transition: 'transform 160ms ease' }} />
          </button>

          {showSettings && (
            <div id="lobby-room-settings" className="advanced-room-settings" style={{ marginTop: '12px', marginBottom: 0, minWidth: 0, boxSizing: 'border-box' }}>
              <fieldset style={{ minWidth: 0 }}>
                <legend>{t.gameMode}</legend>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))', gap: '8px' }}>
                  {GAME_MODES.map(mode => {
                    const disabled = mode === 'DUEL' && players.length > 2;
                    return (
                      <button
                        key={mode}
                        type="button"
                        disabled={disabled}
                        className={`btn ${draftMode === mode ? 'btn-primary' : 'btn-secondary'}`}
                        aria-pressed={draftMode === mode}
                        onClick={() => {
                          setDraftMode(mode);
                          if (mode === 'DUEL') setDraftGuesses(6);
                          if (mode === 'SURVIVAL' && draftDuration === 86400) setDraftDuration(90);
                          if (mode !== 'WORD_RUSH' && ![60, 90, 120, 150, 86400].includes(draftDuration)) {
                            setDraftDuration(90);
                          }
                        }}
                        style={{ padding: '8px 6px', fontSize: '0.82rem', minWidth: 0 }}
                      >
                        {MODE_LABELS[uiLanguage][mode]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>

              <fieldset style={{ minWidth: 0 }}>
                <legend>{isTr ? 'Kelime dili' : 'Word language'}</legend>
                <div className="segmented-settings" style={{ gridTemplateColumns: '1fr 1fr' }}>
                  {(['TR', 'EN'] as const).map(lang => (
                    <button key={lang} type="button" aria-pressed={draftLanguage === lang} onClick={() => setDraftLanguage(lang)}>
                      {lang === 'TR' ? 'Türkçe' : 'English'}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset style={{ minWidth: 0 }}>
                <legend><Timer size={15} aria-hidden="true" /> {isTr ? 'Tur süresi' : 'Round duration'}</legend>
                <div className="segmented-settings five-options">
                  {([60, 90, 120, 150, 86400] as const).map(duration => (
                    <button
                      key={duration}
                      type="button"
                      disabled={draftMode === 'WORD_RUSH' || (draftMode === 'SURVIVAL' && duration === 86400)}
                      aria-pressed={draftMode !== 'WORD_RUSH' && draftDuration === duration}
                      onClick={() => setDraftDuration(duration)}
                    >
                      {duration === 86400 ? '∞' : `${duration}s`}
                    </button>
                  ))}
                </div>
              </fieldset>

              <fieldset style={{ minWidth: 0 }}>
                <legend><Hash size={15} aria-hidden="true" /> {isTr ? 'Tahmin hakkı' : 'Guess limit'}</legend>
                <div className="segmented-settings five-options">
                  {([4, 5, 6, 7, 8] as const).map(guessCount => (
                    <button
                      key={guessCount}
                      type="button"
                      disabled={draftMode === 'DUEL'}
                      aria-pressed={(draftMode === 'DUEL' ? 6 : draftGuesses) === guessCount}
                      onClick={() => setDraftGuesses(guessCount)}
                    >
                      {guessCount}
                    </button>
                  ))}
                </div>
              </fieldset>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(125px, 1fr))', gap: '8px' }}>
                <button
                  type="button"
                  className={`hard-mode-toggle ${draftHardMode ? 'active' : ''}`}
                  aria-pressed={draftHardMode}
                  onClick={() => { setDraftHardMode(v => !v); setDraftDifficulty('NORMAL'); }}
                  style={{ padding: '10px 12px' }}
                >
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span><strong>{isTr ? 'Zor mod' : 'Hard mode'}</strong></span>
                </button>
                <button
                  type="button"
                  className={`hard-mode-toggle ${draftDifficulty === 'HARDCORE' ? 'active' : ''}`}
                  aria-pressed={draftDifficulty === 'HARDCORE'}
                  onClick={() => { setDraftDifficulty(v => v === 'HARDCORE' ? 'NORMAL' : 'HARDCORE'); setDraftHardMode(false); }}
                  style={{ padding: '10px 12px' }}
                >
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span><strong>Hardcore</strong></span>
                </button>
              </div>

              {draftMode === 'CLASSIC' && (
                <label className="hard-mode-toggle" style={{ padding: '10px 12px' }}>
                  <input type="checkbox" checked={draftTeamPlay} onChange={e => setDraftTeamPlay(e.target.checked)} />
                  <span>{isTr ? 'Takımlı oyun (4 takım)' : 'Team play (4 teams)'}</span>
                </label>
              )}

              <label className="hard-mode-toggle" style={{ padding: '10px 12px' }}>
                <input type="checkbox" checked={draftChatEnabled} onChange={e => setDraftChatEnabled(e.target.checked)} />
                <span>{isTr ? 'Oda sohbeti' : 'Room chat'}</span>
              </label>

              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSaveSettings}
                disabled={isSavingSettings}
                style={{ width: '100%', padding: '11px' }}
              >
                {isSavingSettings ? (isTr ? 'Kaydediliyor…' : 'Saving…') : (isTr ? 'Ayarları Uygula' : 'Apply Settings')}
              </button>
            </div>
          )}
        </div>
      )}

      {currentPlayer && (
        <div style={{ marginBottom: '24px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', padding: '16px' }}>
          <h4 style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px', marginBottom: '12px', fontSize: '1rem' }}>
            <Palette size={18} aria-hidden="true" /> {t.yourColor}
          </h4>
          <div style={{ display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap', alignItems: 'center' }}>
            <div 
              style={{ width: '40px', height: '40px', borderRadius: '50%', backgroundColor: currentPlayer.color, border: '4px solid white', boxShadow: 'none', }}
              title={t.currentColorTitle}
            />
            <div style={{ width: '2px', height: '30px', backgroundColor: 'var(--border-color)', margin: '0 8px' }} />
            {room.availableColors && room.availableColors.map((c: string) => (
              <button
                key={c}
                type="button"
                onClick={() => socket.emit('change_color', { roomId: room.id, color: c })}
                style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: c, border: 'none', cursor: 'pointer', opacity: 0.6, transition: 'all 0.2s' }}
                onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; e.currentTarget.style.transform = 'scale(1.1)'; }}
                onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.6'; e.currentTarget.style.transform = 'scale(1)'; }}
                title={t.pickColorTitle}
                aria-label={t.pickColorTitle}
              />
            ))}
          </div>
        </div>
      )}

      <div style={{ backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', padding: '16px', marginBottom: '24px' }}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px', justifyContent: 'center' }}>
          <Users size={20} aria-hidden="true" />
          <span>{isTeamRoom ? (isTr ? 'Takımlar' : 'Teams') : t.opponents} ({players.length}/{room.gameMode === 'DUEL' ? 2 : 8})</span>
        </h3>

        {isTeamRoom ? <TeamPicker room={room} player={player} language={uiLanguage} onTransferHost={handleTransferHost} /> : <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', textAlign: 'left' }}>
          {players.map((p: Player) => (
            <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 12px', backgroundColor: 'var(--bg-primary)', borderRadius: '4px', borderLeft: `4px solid ${p.color}`, flexWrap: 'wrap', minWidth: 0 }}>
              <Avatar size={34} name={p.nickname} variant="beam" colors={getAvatarColors(p.color)} />
              {p.isHost && (
                <span title={t.hostBadge} style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                  <Crown size={18} color="var(--color-accent)" aria-hidden="true" />
                </span>
              )}
              <span style={{ fontWeight: p.id === player.id ? 'bold' : 'normal', color: p.color, fontSize: '1rem', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: '1 1 100px' }}>
                {p.nickname} {p.id === player.id && ` ${t.you}`}
              </span>
              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                {p.isHost ? (
                  <span className="badge badge-info">{isTr ? 'Host' : 'Host'}</span>
                ) : p.isReady ? (
                  <span className="badge badge-success">
                    <Check size={12} aria-hidden="true" /> {isTr ? 'Hazır' : 'Ready'}
                  </span>
                ) : (
                  <span className="badge" style={{ backgroundColor: 'var(--bg-secondary)', color: 'var(--text-muted)', border: '1px solid var(--border-color)' }}>
                    {isTr ? 'Bekliyor' : 'Waiting'}
                  </span>
                )}
                {isHost && !p.isHost && !p.isDisconnected && (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleTransferHost(p)}
                    title={isTr ? `Hostluğu ${p.nickname} oyuncusuna devret` : `Transfer host to ${p.nickname}`}
                    style={{ padding: '4px 8px', fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                  >
                    <Crown size={13} aria-hidden="true" />
                    <span>{isTr ? 'Host yap' : 'Make host'}</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>}
      </div>

      {isHost ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: allGuestsReady ? 'var(--color-correct)' : hasUnreadyGuests ? 'var(--color-present)' : 'var(--text-secondary)' }}>
            {allGuestsReady
              ? (isTr ? `Herkes hazır! (${readyGuestsCount}/${guests.length})` : `Everyone is ready! (${readyGuestsCount}/${guests.length})`)
              : hasUnreadyGuests
                ? (isTr ? `Hazır oyuncular: ${readyGuestsCount}/${guests.length} — Herkes hazır değil.` : `Ready players: ${readyGuestsCount}/${guests.length} — Not everyone is ready.`)
                : (isTr ? 'Katılan oyuncuların hazır durumu burada görünür.' : 'Joining players can mark themselves ready here.')}
          </div>
          <button
            type="button"
            className="btn btn-primary"
            style={{
              width: '100%',
              padding: '16px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px',
              ...(hasUnreadyGuests ? { backgroundColor: 'var(--color-present)', color: '#111827' } : {}),
            }}
            onClick={handleStartGame}
          >
            <Play size={20} aria-hidden="true" />
            <span>{hasUnreadyGuests ? t.forceStartGame : t.startGame}</span>
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <button
            type="button"
            className={`btn ${currentPlayer?.isReady ? 'btn-secondary' : 'btn-primary'}`}
            aria-pressed={Boolean(currentPlayer?.isReady)}
            onClick={handleToggleReady}
            style={{
              width: '100%',
              padding: '14px',
              display: 'flex',
              justifyContent: 'center',
              alignItems: 'center',
              gap: '8px',
              border: currentPlayer?.isReady ? '1px solid var(--color-correct)' : undefined,
              color: currentPlayer?.isReady ? 'var(--color-correct)' : undefined,
            }}
          >
            <Check size={18} aria-hidden="true" />
            <span>
              {currentPlayer?.isReady
                ? (isTr ? 'Hazırsın (İptal et)' : 'Ready (Cancel)')
                : (isTr ? 'Hazırım' : 'I am Ready')}
            </span>
          </button>
          <div style={{ padding: '12px', backgroundColor: 'var(--bg-tile-empty)', borderRadius: '4px', color: 'var(--text-muted)', fontSize: '0.92rem' }}>
            {t.waitingHostToStart}
          </div>
        </div>
      )}
      {room.chatEnabled && <ChatBox key={room.id} roomId={room.id} players={room.players} uiLanguage={uiLanguage} />}
    </div>
  );
};
