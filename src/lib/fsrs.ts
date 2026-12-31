import type { HifzCard } from '../types';

export type ReviewRating = 1 | 2 | 3 | 4; // 1=إعادة (Again), 2=صعب (Hard), 3=جيد (Good), 4=متقن (Easy)

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Lightweight FSRS-inspired Spaced Repetition scheduler for Quran Memorization (Hifz).
 * Computes next optimal review interval based on recall performance, stability, and difficulty.
 */
export function createHifzCard(
  surahNumber: number,
  surahName: string,
  fromAyah: number,
  toAyah: number,
  now = Date.now()
): HifzCard {
  return {
    id: `surah:${surahNumber}:${fromAyah}-${toAyah}`,
    surahNumber,
    surahName,
    fromAyah,
    toAyah,
    stability: 1,
    difficulty: 5,
    reps: 0,
    lapses: 0,
    lastReview: now,
    due: now,
  };
}

export function reviewHifzCard(
  card: HifzCard,
  rating: ReviewRating,
  now = Date.now()
): HifzCard {
  let { stability, difficulty, reps, lapses } = card;

  if (rating === 1) {
    // Forgot / needs immediate re-learning
    lapses += 1;
    reps = 0;
    stability = Math.max(0.5, stability * 0.35);
    difficulty = Math.min(10, difficulty + 1.2);
    return {
      ...card,
      stability: Number(stability.toFixed(2)),
      difficulty: Number(difficulty.toFixed(2)),
      reps,
      lapses,
      lastReview: now,
      due: now + 6 * 60 * 60 * 1000, // Review again in 6 hours
    };
  }

  reps += 1;

  if (rating === 2) {
    // Hard
    difficulty = Math.min(10, difficulty + 0.5);
    stability = reps === 1 ? 1 : stability * 1.35;
  } else if (rating === 3) {
    // Good
    difficulty = Math.max(1, difficulty - 0.15);
    const factor = 2.1 - (difficulty - 1) * 0.08;
    stability = reps === 1 ? 2 : Math.max(stability + 1, stability * factor);
  } else {
    // Easy (متقن)
    difficulty = Math.max(1, difficulty - 0.6);
    const factor = 2.7 - (difficulty - 1) * 0.07;
    stability = reps === 1 ? 4 : Math.max(stability + 2, stability * factor);
  }

  const nextIntervalDays = Math.min(180, Math.max(1, Math.round(stability)));

  return {
    ...card,
    stability: Number(stability.toFixed(2)),
    difficulty: Number(difficulty.toFixed(2)),
    reps,
    lapses,
    lastReview: now,
    due: now + nextIntervalDays * DAY_MS,
  };
}

export function getCardRetentionPercent(card: HifzCard, now = Date.now()): number {
  if (card.reps === 0) return 0;
  const elapsedDays = Math.max(0, (now - card.lastReview) / DAY_MS);
  // Power-law forgetting curve R(t) = (1 + t / (9 * S))^-1
  const retention = Math.pow(1 + elapsedDays / (9 * Math.max(0.5, card.stability)), -1);
  return Math.round(retention * 100);
}
