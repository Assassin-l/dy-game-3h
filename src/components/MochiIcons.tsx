import React from 'react';
import { MascotMood, MOCHI_PALETTES, MochiColor } from '../game/types';

/**
 * Cute mini SVG Mochi icon for Goal badges and UI
 */
export const MochiBadgeIcon: React.FC<{ color: MochiColor; size?: number }> = ({
  color,
  size = 26,
}) => {
  const pal = MOCHI_PALETTES[color];
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" className="shrink-0 drop-shadow-sm">
      {/* Ears by color */}
      {color === 0 && (
        <>
          <ellipse cx="13" cy="9" rx="4.2" ry="8" transform="rotate(-14 13 9)" fill={pal.body} />
          <ellipse cx="13" cy="9.5" rx="2.1" ry="4.5" transform="rotate(-14 13 9.5)" fill={pal.accent} />
          <ellipse cx="27" cy="9" rx="4.2" ry="8" transform="rotate(14 27 9)" fill={pal.body} />
          <ellipse cx="27" cy="9.5" rx="2.1" ry="4.5" transform="rotate(14 27 9.5)" fill={pal.accent} />
        </>
      )}
      {color === 1 && (
        <>
          <circle cx="12" cy="12" r="6" fill={pal.body} />
          <circle cx="28" cy="12" r="6" fill={pal.body} />
          <path d="M20 9 Q21 4 25 3" stroke="#389955" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      )}
      {color === 2 && (
        <>
          <ellipse cx="18" cy="8" rx="3" ry="5" transform="rotate(-20 18 8)" fill="#FFB732" />
          <ellipse cx="22" cy="8.5" rx="2.5" ry="4" transform="rotate(20 22 8.5)" fill="#FFB732" />
        </>
      )}
      {color === 3 && (
        <>
          <circle cx="10" cy="12" r="5.5" fill={pal.body} />
          <circle cx="10" cy="12" r="2.8" fill={pal.accent} />
          <circle cx="30" cy="12" r="5.5" fill={pal.body} />
          <circle cx="30" cy="12" r="2.8" fill={pal.accent} />
        </>
      )}
      {color === 4 && (
        <>
          <polygon points="7,17 11,4 18,11" fill={pal.body} />
          <polygon points="9.5,15 11.5,7.5 16,11.5" fill="#FFC2DC" />
          <polygon points="33,17 29,4 22,11" fill={pal.body} />
          <polygon points="30.5,15 28.5,7.5 24,11.5" fill="#FFC2DC" />
        </>
      )}
      {color === 5 && (
        <>
          <polygon points="7,17 11,5 18,11" fill={pal.body} />
          <polygon points="33,17 29,5 22,11" fill={pal.body} />
        </>
      )}

      {/* Plump Daifuku body */}
      <path
        d="M20 8 C31 8 35 17 34 25 C33 32 27 34 20 34 C13 34 7 32 6 25 C5 17 9 8 20 8 Z"
        fill={pal.body}
        stroke="#FFFFFF"
        strokeWidth="1.6"
      />
      <ellipse cx="14" cy="14" rx="4.2" ry="2.2" transform="rotate(-22 14 14)" fill="rgba(255,255,255,0.45)" />

      {/* Eyes & smile */}
      <circle cx="14.5" cy="21" r="2.2" fill="#3B2835" />
      <circle cx="25.5" cy="21" r="2.2" fill="#3B2835" />
      <circle cx="13.8" cy="20.2" r="0.8" fill="#FFFFFF" />
      <circle cx="24.8" cy="20.2" r="0.8" fill="#FFFFFF" />

      <ellipse cx="11" cy="24.5" rx="2.6" ry="1.5" fill={pal.cheek} opacity="0.5" />
      <ellipse cx="29" cy="24.5" rx="2.6" ry="1.5" fill={pal.cheek} opacity="0.5" />

      {color === 2 ? (
        <polygon points="20,22 23,24.5 20,27 17,24.5" fill="#FF7E2E" />
      ) : (
        <path
          d="M17.5 25 Q20 27.5 22.5 25"
          stroke="#3B2835"
          strokeWidth="1.6"
          fill="none"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
};

export const WaferIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <rect x="3" y="3" width="26" height="26" rx="6" fill="#F8C26E" stroke="#D98B2B" strokeWidth="2.2" />
    <path d="M11 4 V28 M21 4 V28 M4 11 H28 M4 21 H28" stroke="#C87A1F" strokeWidth="1.6" opacity="0.55" />
    <ellipse cx="11" cy="9" rx="4" ry="1.8" transform="rotate(-20 11 9)" fill="#FFF8DC" opacity="0.6" />
  </svg>
);

export const MarshmallowIcon: React.FC<{ size?: number }> = ({ size = 24 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" className="shrink-0">
    <rect x="4" y="6" width="24" height="20" rx="9" fill="#FFF9FB" stroke="#E5B9CB" strokeWidth="2" />
    <path d="M7 11 Q16 3 25 11 Q21 15 16 11 Q11 15 7 11 Z" fill="#FF92B8" />
    <path d="M10.5 18 Q12 20 13.5 18" stroke="#7A5666" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    <path d="M18.5 18 Q20 20 21.5 18" stroke="#7A5666" strokeWidth="1.6" fill="none" strokeLinecap="round" />
  </svg>
);

/**
 * Animated Mascot Companion ("糯米猫团长") reacting live to player combos & moods!
 */
export const MochiMascot: React.FC<{ mood: MascotMood }> = ({ mood }) => {
  const isJumping = mood === 'excited' || mood === 'fever' || mood === 'victory';
  return (
    <div
      className={`mascot-avatar ${isJumping ? 'mascot-bounce' : 'mascot-sway'}`}
      aria-label="糯米团子管家"
    >
      <svg width="54" height="54" viewBox="0 0 64 64">
        {/* Crown on victory / fever */}
        {(mood === 'victory' || mood === 'fever') && (
          <path
            d="M22 14 L20 6 L27 11 L32 4 L37 11 L44 6 L42 14 Z"
            fill="#FFD93D"
            stroke="#E59800"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        )}

        {/* Cat Ears */}
        <polygon points="14,27 18,11 28,19" fill="#FFF7FA" stroke="#E8B8CA" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="17.5,24 19.5,15 25,19.5" fill="#FFB3CE" />
        <polygon points="50,27 46,11 36,19" fill="#FFF7FA" stroke="#E8B8CA" strokeWidth="2.2" strokeLinejoin="round" />
        <polygon points="46.5,24 44.5,15 39,19.5" fill="#FFB3CE" />

        {/* Plump Mochi Cat Body */}
        <path
          d="M32 16 C48 16 55 27 54 40 C53 51 44 55 32 55 C20 55 11 51 10 40 C9 27 16 16 32 16 Z"
          fill="#FFFDFD"
          stroke="#E8B8CA"
          strokeWidth="2.4"
        />

        {/* Strawberry blush cheeks */}
        <ellipse cx="19" cy="39" rx="4.5" ry="2.6" fill="#FF92B4" opacity="0.6" />
        <ellipse cx="45" cy="39" rx="4.5" ry="2.6" fill="#FF92B4" opacity="0.6" />

        {/* Eyes by mood */}
        {mood === 'happy' || mood === 'victory' ? (
          <>
            <path d="M20 34 Q24 29 28 34" stroke="#422B3A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
            <path d="M36 34 Q40 29 44 34" stroke="#422B3A" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          </>
        ) : mood === 'excited' || mood === 'fever' ? (
          <>
            <circle cx="24" cy="34" r="4" fill="#422B3A" />
            <circle cx="40" cy="34" r="4" fill="#422B3A" />
            <path d="M24 30.8 L24.9 33.1 L27.2 34 L24.9 34.9 L24 37.2 L23.1 34.9 L20.8 34 L23.1 33.1 Z" fill="#FFF59D" />
            <path d="M40 30.8 L40.9 33.1 L43.2 34 L40.9 34.9 L40 37.2 L39.1 34.9 L36.8 34 L39.1 33.1 Z" fill="#FFF59D" />
          </>
        ) : mood === 'worried' ? (
          <>
            <circle cx="24" cy="34" r="3.2" fill="#422B3A" />
            <circle cx="40" cy="34" r="3.2" fill="#422B3A" />
            <path d="M19 28 L27 30" stroke="#422B3A" strokeWidth="2" strokeLinecap="round" />
            <path d="M45 28 L37 30" stroke="#422B3A" strokeWidth="2" strokeLinecap="round" />
            {/* Cute sweat drop */}
            <path d="M51 22 Q54 27 51 29 Q48 27 51 22 Z" fill="#7AD2FF" />
          </>
        ) : (
          <>
            <circle cx="24" cy="34" r="3.5" fill="#422B3A" />
            <circle cx="40" cy="34" r="3.5" fill="#422B3A" />
            <circle cx="22.8" cy="32.6" r="1.3" fill="#FFFFFF" />
            <circle cx="38.8" cy="32.6" r="1.3" fill="#FFFFFF" />
          </>
        )}

        {/* Cute Kitty Mouth */}
        {mood === 'excited' || mood === 'fever' || mood === 'victory' ? (
          <path d="M27 40 Q32 47 37 40 Z" fill="#FF7EA5" stroke="#422B3A" strokeWidth="2" strokeLinejoin="round" />
        ) : mood === 'worried' ? (
          <path d="M28 43 Q32 39.5 36 43" stroke="#422B3A" strokeWidth="2.2" fill="none" strokeLinecap="round" />
        ) : (
          <path
            d="M27.5 40 Q30 43 32 40 Q34 43 36.5 40"
            stroke="#422B3A"
            strokeWidth="2.2"
            fill="none"
            strokeLinecap="round"
          />
        )}

        {/* Little pink bow tie */}
        <polygon points="27,54 32,51.5 32,56.5" fill="#FF70A1" />
        <polygon points="37,54 32,51.5 32,56.5" fill="#FF70A1" />
        <circle cx="32" cy="54" r="2" fill="#FFE2EC" />
      </svg>
    </div>
  );
};
