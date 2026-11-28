'use client';

import { useId } from 'react';

export function CalicoCatSvg({ variant = 'happy' }) {
  const uid = useId();
  const clipId = `cathead-${uid}`;
  const isCrowned = variant === 'crowned';
  const isDizzy = variant === 'dizzy';
  const isPeek = variant === 'peek';

  return (
    <svg viewBox="0 0 100 100" className="cat-svg" aria-hidden="true">
      <defs>
        <clipPath id={clipId}>
          <path d="M18 54 C18 33 31 24 50 24 C69 24 82 33 82 54 C82 74 68 84 50 84 C32 84 18 74 18 54 Z" />
        </clipPath>
      </defs>

      {/* Left Ear (Orange calico) */}
      <path
        d="M21 44 L17 17 C16.5 13 21 11 24 14 L42 29 Z"
        fill="#F4933E"
        stroke="#5D3A1A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M23.5 38 L21.5 21 L35 30 Z" fill="#F8B4BE" />

      {/* Right Ear (Dark brown-grey calico) */}
      <path
        d="M79 44 L83 17 C83.5 13 79 11 76 14 L58 29 Z"
        fill="#4E3A35"
        stroke="#5D3A1A"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M76.5 38 L78.5 21 L65 30 Z" fill="#F8B4BE" />

      {/* Base White Head */}
      <path
        d="M18 54 C18 33 31 24 50 24 C69 24 82 33 82 54 C82 74 68 84 50 84 C32 84 18 74 18 54 Z"
        fill="#FFFDF9"
      />

      {/* Calico Patches Clipped to Head */}
      <g clipPath={`url(#${clipId})`}>
        <path d="M12 20 C35 20 46 31 43 47 C40 57 25 58 14 52 Z" fill="#F4933E" />
        <path d="M88 20 C65 20 55 32 58 48 C61 57 76 58 87 51 Z" fill="#4E3A35" />
        <ellipse cx="50" cy="83" rx="26" ry="6" fill="#F4EFE6" opacity="0.55" />
      </g>

      {/* Head Outline */}
      <path
        d="M18 54 C18 33 31 24 50 24 C69 24 82 33 82 54 C82 74 68 84 50 84 C32 84 18 74 18 54 Z"
        fill="none"
        stroke="#5D3A1A"
        strokeWidth="2.5"
      />

      {/* Cheek Blushes */}
      <ellipse cx="27" cy="64" rx="5.2" ry="3.0" fill="#F8B4BE" opacity="0.72" />
      <ellipse cx="73" cy="64" rx="5.2" ry="3.0" fill="#F8B4BE" opacity="0.72" />

      {/* Eyes */}
      {isDizzy ? (
        <>
          <path d="M31 53 L39 61 M39 53 L31 61" stroke="#4A2A10" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M61 53 L69 61 M69 53 L61 61" stroke="#4A2A10" strokeWidth="3.2" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="35" cy="56" rx="5.8" ry="6.6" fill="#3B210B" />
          <ellipse cx="35" cy="57" rx="4.2" ry="4.6" fill="#6E3D13" />
          <circle cx="33.2" cy="53.5" r="2.2" fill="#FFFFFF" />
          <circle cx="37.2" cy="58.2" r="1.0" fill="#FFFFFF" opacity="0.85" />

          <ellipse cx="65" cy="56" rx="5.8" ry="6.6" fill="#3B210B" />
          <ellipse cx="65" cy="57" rx="4.2" ry="4.6" fill="#6E3D13" />
          <circle cx="63.2" cy="53.5" r="2.2" fill="#FFFFFF" />
          <circle cx="67.2" cy="58.2" r="1.0" fill="#FFFFFF" opacity="0.85" />
        </>
      )}

      {/* Nose & Mouth */}
      <path d="M46.5 61.5 Q50 59.5 53.5 61.5 Q51.8 65.2 50 65.2 Q48.2 65.2 46.5 61.5 Z" fill="#F47E8E" />
      {isDizzy ? (
        <ellipse cx="50" cy="69" rx="3.8" ry="3.2" fill="#F47E8E" stroke="#5D3A1A" strokeWidth="1.8" />
      ) : (
        <>
          <path
            d="M44 67 Q47 71 50 66 Q53 71 56 67"
            fill="none"
            stroke="#5D3A1A"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path d="M47 68 Q50 73 53 68 Z" fill="#F47E8E" />
        </>
      )}

      {/* Whiskers */}
      <line x1="14" y1="58" x2="24" y2="60" stroke="#8C6D56" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="14" y1="65" x2="24" y2="64.5" stroke="#8C6D56" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="86" y1="58" x2="76" y2="60" stroke="#8C6D56" strokeWidth="1.7" strokeLinecap="round" />
      <line x1="86" y1="65" x2="76" y2="64.5" stroke="#8C6D56" strokeWidth="1.7" strokeLinecap="round" />

      {/* Two White Front Paws */}
      {isPeek ? (
        <>
          <ellipse cx="30" cy="91" rx="10" ry="7" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="2.5" />
          <line x1="27" y1="88" x2="27" y2="93" stroke="#D8C3B4" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="33" y1="88" x2="33" y2="93" stroke="#D8C3B4" strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="70" cy="91" rx="10" ry="7" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="2.5" />
          <line x1="67" y1="88" x2="67" y2="93" stroke="#D8C3B4" strokeWidth="1.8" strokeLinecap="round" />
          <line x1="73" y1="88" x2="73" y2="93" stroke="#D8C3B4" strokeWidth="1.8" strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx="32" cy="87" rx="10.5" ry="7.2" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="2.4" />
          <line x1="29" y1="85" x2="29" y2="91" stroke="#D8C3B4" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="35" y1="85" x2="35" y2="91" stroke="#D8C3B4" strokeWidth="1.7" strokeLinecap="round" />
          <ellipse cx="68" cy="87" rx="10.5" ry="7.2" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="2.4" />
          <line x1="65" y1="85" x2="65" y2="91" stroke="#D8C3B4" strokeWidth="1.7" strokeLinecap="round" />
          <line x1="71" y1="85" x2="71" y2="91" stroke="#D8C3B4" strokeWidth="1.7" strokeLinecap="round" />
        </>
      )}

      {isCrowned && (
        <g transform="translate(33, 2)">
          <path
            d="M3 19 L1 6 L11 13 L17 2 L23 13 L33 6 L31 19 Z"
            fill="#FFC61A"
            stroke="#5D3A1A"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <circle cx="17" cy="14" r="2.2" fill="#F47B7B" />
          <circle cx="9" cy="15.5" r="1.6" fill="#4DD2F7" />
          <circle cx="25" cy="15.5" r="1.6" fill="#4DD2F7" />
        </g>
      )}
    </svg>
  );
}

export function MetoDukoLogo() {
  return (
    <svg viewBox="0 0 320 172" className="logo-svg" role="img" aria-label="MetoDuko">
      {/* Peeking calico cat mascot tucked above the letters */}
      <g transform="translate(115, -4) scale(0.9)">
        <path
          d="M21 44 L17 17 C16.5 13 21 11 24 14 L42 29 Z"
          fill="#F4933E"
          stroke="#5D3A1A"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M24 38 L22 22 L35 30 Z" fill="#F8B4BE" />
        <path
          d="M79 44 L83 17 C83.5 13 79 11 76 14 L58 29 Z"
          fill="#4E3A35"
          stroke="#5D3A1A"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <path d="M76 38 L78 22 L65 30 Z" fill="#F8B4BE" />
        <ellipse cx="50" cy="48" rx="31" ry="24" fill="#FFFDF9" stroke="#5D3A1A" strokeWidth="2.6" />
        <path d="M22 40 C26 27 42 24 44 38 C42 46 27 46 22 40 Z" fill="#F4933E" />
        <path d="M78 40 C74 27 58 24 56 38 C58 46 73 46 78 40 Z" fill="#4E3A35" />
        <circle cx="37" cy="47" r="4.3" fill="#3B210B" />
        <circle cx="35.6" cy="45.2" r="1.6" fill="#FFFFFF" />
        <circle cx="63" cy="47" r="4.3" fill="#3B210B" />
        <circle cx="61.6" cy="45.2" r="1.6" fill="#FFFFFF" />
        <ellipse cx="50" cy="52" rx="3" ry="2" fill="#F47E8E" />
        <path d="M46 56 Q50 59 54 56" fill="none" stroke="#5D3A1A" strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Row 1: M E T O */}
      <g transform="translate(3, 44)">
        <g transform="translate(22, 4)">
          <path
            d="M8 52 L8 10 Q8 4 15 4 L21 4 Q25 4 27 9 L35 30 L43 9 Q45 4 49 4 L55 4 Q62 4 62 10 L62 52 Q62 58 55 58 L50 58 Q44 58 44 52 L44 31 L38 45 Q35 50 32 45 L26 31 L26 52 Q26 58 20 58 L15 58 Q8 58 8 52 Z"
            fill="#F6BE35"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M12 51 L12 11 Q12 8 16 8 L20 8 L35 38 L50 8 L54 8 Q58 8 58 11 L58 51"
            fill="none"
            stroke="#FFF7DC"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        </g>

        <g transform="translate(94, 4)">
          <path
            d="M8 52 L8 10 Q8 4 15 4 L50 4 Q56 4 56 10 L56 14 Q56 20 50 20 L26 20 L26 24 L45 24 Q51 24 51 30 L51 33 Q51 39 45 39 L26 39 L26 42 L51 42 Q57 42 57 48 L57 52 Q57 58 51 58 L15 58 Q8 58 8 52 Z"
            fill="#F37B7B"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M14 11 L14 51 M14 11 L49 11 M14 31.5 L44 31.5 M14 51 L50 51"
            fill="none"
            stroke="#FFE9E9"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        </g>

        <g transform="translate(160, 4)">
          <path
            d="M10 4 L54 4 Q60 4 60 10 L60 14 Q60 20 54 20 L41 20 L41 52 Q41 58 35 58 L29 58 Q23 58 23 52 L23 20 L10 20 Q4 20 4 14 L4 10 Q4 4 10 4 Z"
            fill="#7AD8A8"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M11 11 L53 11 M32 13 L32 51"
            fill="none"
            stroke="#EDFFF5"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        </g>

        <g transform="translate(228, 5)">
          <circle cx="29" cy="29" r="27" fill="#F8C63D" stroke="#5D3A1A" strokeWidth="3.2" />
          <circle cx="29" cy="29" r="20" fill="#E8A41B" stroke="#FFF4C9" strokeWidth="1.8" strokeDasharray="4 3" />
          <circle cx="22" cy="22" r="3.2" fill="#5D3A1A" />
          <circle cx="36" cy="22" r="3.2" fill="#5D3A1A" />
          <circle cx="22" cy="36" r="3.2" fill="#5D3A1A" />
          <circle cx="36" cy="36" r="3.2" fill="#5D3A1A" />
          <path d="M22 22 L36 36 M36 22 L22 36" stroke="#FFF7DC" strokeWidth="2.1" strokeLinecap="round" />
        </g>
      </g>

      {/* Row 2: D U K O */}
      <g transform="translate(3, 108)">
        <g transform="translate(22, 4)">
          <path
            d="M8 8 Q8 3 14 3 L30 3 C51 3 60 15 60 30 C60 45 51 57 30 57 L14 57 Q8 57 8 51 Z"
            fill="#7AD8A8"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M24 18 L24 42 L31 42 C41 42 44 37 44 30 C44 23 41 18 31 18 Z"
            fill="#FBE8CF"
            stroke="#5D3A1A"
            strokeWidth="2.6"
          />
          <path
            d="M13 8 L29 8 C46 8 54 18 54 30 C54 42 46 52 29 52 L13 52 Z"
            fill="none"
            stroke="#EDFFF5"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
          />
        </g>

        <g transform="translate(90, 4)">
          <path
            d="M8 9 Q8 3 15 3 L19 3 Q26 3 26 9 L26 35 C26 42 30 45 35 45 C40 45 44 42 44 35 L44 9 Q44 3 51 3 L55 3 Q62 3 62 9 L62 36 C62 51 50 59 35 59 C20 59 8 51 8 36 Z"
            fill="#70C7F2"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M14 9 L14 36 C14 47 23 54 35 54 C47 54 56 47 56 36 L56 9"
            fill="none"
            stroke="#EAF8FF"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        </g>

        <g transform="translate(159, 4)">
          <path
            d="M8 9 Q8 3 15 3 L19 3 Q25 3 25 9 L25 23 L41 6 Q45 2 50 5 L53 8 Q57 12 53 16 L36 30 L54 45 Q58 49 54 54 L50 57 Q45 60 40 55 L25 40 L25 52 Q25 58 19 58 L15 58 Q8 58 8 52 Z"
            fill="#F37B7B"
            stroke="#5D3A1A"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <path
            d="M13 9 L13 52 M21 28 L46 9 M21 33 L47 52"
            fill="none"
            stroke="#FFE9E9"
            strokeWidth="1.9"
            strokeDasharray="4 3.5"
            strokeLinecap="round"
          />
        </g>

        <g transform="translate(228, 4)">
          <circle cx="29" cy="29" r="27" fill="#F8C63D" stroke="#5D3A1A" strokeWidth="3.2" />
          <circle cx="29" cy="29" r="20" fill="#E8A41B" stroke="#FFF4C9" strokeWidth="1.8" strokeDasharray="4 3" />
          <circle cx="22" cy="22" r="3.2" fill="#5D3A1A" />
          <circle cx="36" cy="22" r="3.2" fill="#5D3A1A" />
          <circle cx="22" cy="36" r="3.2" fill="#5D3A1A" />
          <circle cx="36" cy="36" r="3.2" fill="#5D3A1A" />
          <path d="M22 22 L36 36 M36 22 L22 36" stroke="#FFF7DC" strokeWidth="2.1" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}

export function AvatarBadgeSvg() {
  return (
    <svg viewBox="0 0 48 48" className="avatar-badge-svg" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#E8F9FF" stroke="#36C9F6" strokeWidth="3.5" />
      <path d="M12 22 L11 11 L19 16 Z" fill="#6F7785" stroke="#424954" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M36 22 L37 11 L29 16 Z" fill="#6F7785" stroke="#424954" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="24" cy="25" r="13" fill="#FFFFFF" stroke="#424954" strokeWidth="1.8" />
      <path d="M12 21 C14 14 21 12 24 17 C27 12 34 14 36 21 C32 23 28 21 24 23 C20 21 16 23 12 21 Z" fill="#6F7785" />
      <circle cx="19.5" cy="25.5" r="2" fill="#2A2F38" />
      <circle cx="28.5" cy="25.5" r="2" fill="#2A2F38" />
      <circle cx="19" cy="24.8" r="0.7" fill="#FFFFFF" />
      <circle cx="28" cy="24.8" r="0.7" fill="#FFFFFF" />
      <ellipse cx="24" cy="28.5" rx="1.8" ry="1.2" fill="#F47E8E" />
      <path d="M21.5 31 Q24 33 26.5 31" fill="none" stroke="#424954" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function HeartSvg({ filled, shielded = false }) {
  const uid = useId();
  const heartGrad = `heartg-${uid}`;
  const shieldGrad = `shieldg-${uid}`;

  return (
    <svg viewBox="0 0 48 48" className="heart-svg" aria-hidden="true">
      {filled ? (
        <>
          <defs>
            <linearGradient id={heartGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FF6B7A" />
              <stop offset="55%" stopColor="#EE354D" />
              <stop offset="100%" stopColor="#C81D38" />
            </linearGradient>
          </defs>
          <path
            d="M24 41 C24 41 6 29.5 6 17.5 C6 11.2 10.8 7 16.5 7 C20.1 7 22.8 9 24 11.4 C25.2 9 27.9 7 31.5 7 C37.2 7 42 11.2 42 17.5 C42 29.5 24 41 24 41 Z"
            fill={`url(#${heartGrad})`}
            stroke="#8C1728"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse cx="15" cy="14.5" rx="3.8" ry="2.2" transform="rotate(-28 15 14.5)" fill="#FFFFFF" opacity="0.65" />
        </>
      ) : (
        <path
          d="M24 41 C24 41 6 29.5 6 17.5 C6 11.2 10.8 7 16.5 7 C20.1 7 22.8 9 24 11.4 C25.2 9 27.9 7 31.5 7 C37.2 7 42 11.2 42 17.5 C42 29.5 24 41 24 41 Z"
          fill="#E8DFD5"
          stroke="#B6A596"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      )}

      {shielded && (
        <>
          <defs>
            <linearGradient id={shieldGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#7EE8FF" stopOpacity="0.88" />
              <stop offset="100%" stopColor="#2B93F0" stopOpacity="0.82" />
            </linearGradient>
          </defs>
          <path
            d="M24 3 L42 9.5 L40 26 C39 34 32 41 24 45 C16 41 9 34 8 26 L6 9.5 Z"
            fill={`url(#${shieldGrad})`}
            stroke="#1E66C4"
            strokeWidth="2.2"
            strokeLinejoin="round"
          />
          <ellipse cx="24" cy="27" rx="4.5" ry="3.5" fill="#FFE073" stroke="#7A4C10" strokeWidth="1.2" />
          <circle cx="18.5" cy="21" r="1.9" fill="#FFE073" stroke="#7A4C10" strokeWidth="1" />
          <circle cx="22.2" cy="18.8" r="1.9" fill="#FFE073" stroke="#7A4C10" strokeWidth="1" />
          <circle cx="25.8" cy="18.8" r="1.9" fill="#FFE073" stroke="#7A4C10" strokeWidth="1" />
          <circle cx="29.5" cy="21" r="1.9" fill="#FFE073" stroke="#7A4C10" strokeWidth="1" />
        </>
      )}
    </svg>
  );
}

export function PowerUpIconSvg({ type }) {
  const uid = useId();

  if (type === 'catScan') {
    const lensId = `lens-${uid}`;
    return (
      <svg viewBox="0 0 64 64" className="powerup-svg" aria-hidden="true">
        <defs>
          <radialGradient id={lensId} cx="40%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FFFDF5" />
            <stop offset="100%" stopColor="#CFEFFF" />
          </radialGradient>
        </defs>
        <rect
          x="38"
          y="38"
          width="10"
          height="22"
          rx="5"
          transform="rotate(-42 43 49)"
          fill="#F7B728"
          stroke="#5D3A1A"
          strokeWidth="2.5"
        />
        <circle cx="26" cy="25" r="18" fill="#E3EBF2" stroke="#5D3A1A" strokeWidth="2.5" />
        <circle cx="26" cy="25" r="13.5" fill={`url(#${lensId})`} stroke="#9AAEC2" strokeWidth="1.8" />
        <ellipse cx="26" cy="28.5" rx="5.2" ry="4" fill="#FFC11E" stroke="#8C5308" strokeWidth="1.4" />
        <circle cx="19.8" cy="21.5" r="2.2" fill="#FFC11E" stroke="#8C5308" strokeWidth="1.2" />
        <circle cx="24" cy="19" r="2.2" fill="#FFC11E" stroke="#8C5308" strokeWidth="1.2" />
        <circle cx="28.4" cy="19" r="2.2" fill="#FFC11E" stroke="#8C5308" strokeWidth="1.2" />
        <circle cx="32.4" cy="21.5" r="2.2" fill="#FFC11E" stroke="#8C5308" strokeWidth="1.2" />
      </svg>
    );
  }

  if (type === 'pawSwipe') {
    const orbId = `orb-${uid}`;
    return (
      <svg viewBox="0 0 64 64" className="powerup-svg" aria-hidden="true">
        <defs>
          <linearGradient id={orbId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FF7F9E" />
            <stop offset="50%" stopColor="#7B6EF6" />
            <stop offset="100%" stopColor="#39C7F5" />
          </linearGradient>
        </defs>
        <path
          d="M10 18 L17 22 L13 28"
          fill="none"
          stroke="#39C7F5"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M54 14 L48 21 L54 25"
          fill="none"
          stroke="#FFC61A"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="32" cy="34" r="20" fill={`url(#${orbId})`} stroke="#5D3A1A" strokeWidth="2.5" />
        <path d="M13 33 Q32 41 51 33" fill="none" stroke="#FFD23F" strokeWidth="4.5" strokeLinecap="round" />
        <ellipse cx="32" cy="37" rx="6.2" ry="4.6" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="1.5" />
        <circle cx="24.5" cy="28.5" r="2.6" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="1.3" />
        <circle cx="29.5" cy="25.5" r="2.6" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="1.3" />
        <circle cx="34.8" cy="25.5" r="2.6" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="1.3" />
        <circle cx="39.5" cy="28.5" r="2.6" fill="#FFFFFF" stroke="#5D3A1A" strokeWidth="1.3" />
      </svg>
    );
  }

  if (type === 'nineLives') {
    const sgId = `nineshield-${uid}`;
    return (
      <svg viewBox="0 0 64 64" className="powerup-svg" aria-hidden="true">
        <defs>
          <linearGradient id={sgId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#60D7FF" />
            <stop offset="100%" stopColor="#276FDB" />
          </linearGradient>
        </defs>
        <path
          d="M32 6 L54 14 L51 35 C49 46 41 54 32 58 C23 54 15 46 13 35 L10 14 Z"
          fill="#FFC836"
          stroke="#5D3A1A"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path
          d="M32 11 L49 17.5 L46.5 34.5 C44.5 43.5 38.5 49.5 32 53 C25.5 49.5 19.5 43.5 17.5 34.5 L15 17.5 Z"
          fill={`url(#${sgId})`}
          stroke="#194B9E"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path d="M23 26 L21 19 L27 22.5 Z" fill="#FFE073" stroke="#7A4C10" strokeWidth="1.4" strokeLinejoin="round" />
        <path d="M41 26 L43 19 L37 22.5 Z" fill="#FFE073" stroke="#7A4C10" strokeWidth="1.4" strokeLinejoin="round" />
        <ellipse cx="32" cy="32" rx="10" ry="8.5" fill="#FFE073" stroke="#7A4C10" strokeWidth="1.6" />
        <circle cx="28.5" cy="31" r="1.4" fill="#5D3A1A" />
        <circle cx="35.5" cy="31" r="1.4" fill="#5D3A1A" />
        <path d="M30 35 Q32 37 34 35" fill="none" stroke="#5D3A1A" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 64 64" className="powerup-svg" aria-hidden="true">
      <rect x="10" y="10" width="44" height="44" rx="12" fill="#FFF2D6" stroke="#E0C39C" strokeWidth="2.2" />
      <path d="M22 22 L42 42 M42 22 L22 42" stroke="#5D3A1A" strokeWidth="6.5" strokeLinecap="round" />
      <path
        d="M51 9 L53 14 L58 16 L53 18 L51 23 L49 18 L44 16 L49 14 Z"
        fill="#FFC61A"
        stroke="#5D3A1A"
        strokeWidth="1"
      />
      <path d="M13 43 L14.5 46.5 L18 48 L14.5 49.5 L13 53 L11.5 49.5 L8 48 L11.5 46.5 Z" fill="#39C7F5" />
    </svg>
  );
}

export function HexBadgeSvg({ day, state }) {
  let fill = '#B8AAA0';
  let stroke = '#8D7D72';
  let extraClass = 'hex-upcoming';

  if (state === 'completed') {
    fill = '#FF9C2A';
    stroke = '#C8650A';
    extraClass = 'hex-completed';
  } else if (state === 'current') {
    fill = '#3BD0F5';
    stroke = '#158FC4';
    extraClass = 'hex-current';
  }

  return (
    <svg viewBox="0 0 46 52" className={`hex-svg ${extraClass}`} aria-hidden="true">
      <polygon
        points="23,3 43,14.5 43,37.5 23,49 3,37.5 3,14.5"
        fill={fill}
        stroke={stroke}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <polygon
        points="23,7.5 38.5,16.5 38.5,35.5 23,44.5 7.5,35.5 7.5,16.5"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="1.4"
        opacity="0.45"
      />
      <text
        x="23"
        y="31.5"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="18"
        fontWeight="800"
        fontFamily="ui-rounded, 'SF Pro Rounded', 'Nunito', system-ui, sans-serif"
      >
        {day}
      </text>
    </svg>
  );
}

export function CrossMarkSvg() {
  return (
    <svg viewBox="0 0 40 40" className="cell-cross-mark" aria-hidden="true">
      <path d="M9 9 L31 31 M31 9 L9 31" stroke="#5D3A1A" strokeWidth="6.5" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsGearIcon() {
  return (
    <svg viewBox="0 0 24 24" className="ui-icon" aria-hidden="true">
      <path
        d="M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58a.5.5 0 0 0 .12-.64l-1.92-3.32a.5.5 0 0 0-.6-.22l-2.39.96a7.1 7.1 0 0 0-1.63-.94l-.36-2.54a.49.49 0 0 0-.49-.42h-3.84a.49.49 0 0 0-.49.42l-.36 2.54c-.59.23-1.13.55-1.63.94l-2.39-.96a.5.5 0 0 0-.6.22L2.71 8.84a.49.49 0 0 0 .12.64l2.03 1.58c-.05.3-.07.62-.07.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.64l1.92 3.32c.13.22.39.31.6.22l2.39-.96c.5.39 1.04.71 1.63.94l.36 2.54c.04.24.25.42.49.42h3.84c.24 0 .45-.18.49-.42l.36-2.54c.59-.23 1.13-.55 1.63-.94l2.39.96c.22.09.47 0 .6-.22l1.92-3.32a.49.49 0 0 0-.12-.64l-2.01-1.58zM12 15.6A3.6 3.6 0 1 1 12 8.4a3.6 3.6 0 0 1 0 7.2z"
        fill="currentColor"
      />
    </svg>
  );
}
