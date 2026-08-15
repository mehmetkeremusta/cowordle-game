import { TileColor } from '../types';
import toast from 'react-hot-toast';

export const shareResult = (colorsMatrix: TileColor[][], guessesCount: number, maxGuesses: number, modeName: string, isSolved: boolean) => {
  const isColorblind = localStorage.getItem('wordle_colorblind') === 'true';
  
  const correctEmoji = isColorblind ? '🟧' : '🟩';
  const presentEmoji = isColorblind ? '🟦' : '🟨';
  const absentEmoji = '⬛';

  const grid = colorsMatrix.map(row => {
    return row.map(color => {
      if (color === 'correct') return correctEmoji;
      if (color === 'present') return presentEmoji;
      return absentEmoji;
    }).join('');
  }).join('\n');

  const title = `Cowordle (${modeName}) ${isSolved ? guessesCount : 'X'}/${maxGuesses}\n\n`;
  const textToShare = title + grid;

  if (navigator.share) {
    navigator.share({
      title: 'Cowordle',
      text: textToShare
    }).catch(() => {
      // Fallback to clipboard
      copyToClipboard(textToShare);
    });
  } else {
    copyToClipboard(textToShare);
  }
};

const copyToClipboard = (text: string) => {
  navigator.clipboard.writeText(text).then(() => {
    toast.success('Sonuç panoya kopyalandı!');
  }).catch(() => {
    toast.error('Kopyalama başarısız oldu.');
  });
};
