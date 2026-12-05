// 12 tàu lượn, mỗi chuyến đổi một tàu. Người chơi sưu tầm con dấu từng tàu trong "Park Passport".
// Màu và kiểu cảnh nền gửi nguyên cho trang game vẽ (public/js/world.js), nên chỉ cần sửa ở đây.
export const RIDES = [
  {
    id: 'thunder', name: 'THUNDER LOOP', emoji: '⚡',
    sky: ['#4fb3f0', '#d4f1ff'], sun: '#fff4b8',
    far: { kind: 'hills', color: '#8fcf8a' }, mid: { kind: 'trees', color: '#4f9a52' },
    ground: '#7cbd5c', track: '#e63946', support: '#f1faee', train: ['#e63946', '#ffd166'], accent: '#e63946', skyline: '#9cc8e0',
  },
  {
    id: 'dragon', name: 'DRAGON FURY', emoji: '🐉',
    sky: ['#ff8f5a', '#ffe3b8'], sun: '#fff1c1',
    far: { kind: 'mountains', color: '#cf7a55' }, mid: { kind: 'pagodas', color: '#8b3a2b' },
    ground: '#c2925e', track: '#c1121f', support: '#2b2d42', train: ['#c1121f', '#ffb703'], accent: '#c1121f', skyline: '#e8a27c',
  },
  {
    id: 'space', name: 'SPACE ROCKET', emoji: '🚀',
    sky: ['#070b24', '#2c2f7a'], stars: true, moon: true,
    far: { kind: 'planets', color: '#3b3f8f' }, mid: { kind: 'towers', color: '#20245e' },
    ground: '#262a5c', track: '#00f5d4', support: '#9b5de5', train: ['#9b5de5', '#00f5d4'], accent: '#7b2cbf', skyline: '#3a3f8f',
  },
  {
    id: 'jungle', name: 'JUNGLE EXPRESS', emoji: '🌴',
    sky: ['#6fd0b5', '#ecf8de'], sun: '#fffbd0',
    far: { kind: 'hills', color: '#55b98a' }, mid: { kind: 'palms', color: '#2d6a4f' },
    ground: '#78c99d', track: '#f4a261', support: '#6b4f2a', train: ['#2a9d8f', '#e9c46a'], accent: '#2a9d8f', skyline: '#9fd8c0',
  },
  {
    id: 'ice', name: 'ICE AVALANCHE', emoji: '❄️',
    sky: ['#8ccdf5', '#f2fbff'], sun: '#ffffff',
    far: { kind: 'snowpeaks', color: '#c9dcef' }, mid: { kind: 'pines', color: '#2f6f73' },
    ground: '#e8f3fb', track: '#4cc9f0', support: '#ffffff', train: ['#4361ee', '#4cc9f0'], accent: '#4361ee', skyline: '#b8d5ec',
  },
  {
    id: 'desert', name: 'DESERT SCORPION', emoji: '🦂',
    sky: ['#f88c1e', '#ffe7a0'], sun: '#fff6cf',
    far: { kind: 'dunes', color: '#e7a45e' }, mid: { kind: 'cacti', color: '#5f8f45' },
    ground: '#f0c47a', track: '#7f4f24', support: '#3d2c1e', train: ['#bc6c25', '#fefae0'], accent: '#bc6c25', skyline: '#f1b673',
  },
  {
    id: 'pirate', name: 'PIRATE PLUNGE', emoji: '🏴‍☠️',
    sky: ['#3fc1e0', '#cbf1f8'], sun: '#fff8d6',
    far: { kind: 'sea', color: '#0a8fc0' }, mid: { kind: 'ships', color: '#5a3e2b' },
    ground: '#ead9a8', track: '#3d405b', support: '#81b29a', train: ['#3d405b', '#f2cc8f'], accent: '#3d405b', skyline: '#93d6ea',
  },
  {
    id: 'candy', name: 'CANDY TWISTER', emoji: '🍭',
    sky: ['#ffa6c9', '#ffe8ef'], sun: '#fff5fa',
    far: { kind: 'hills', color: '#d2b6e0' }, mid: { kind: 'lollipops', color: '#ff5fa2' },
    ground: '#ffc6dc', track: '#ff006e', support: '#ffffff', train: ['#ff006e', '#8338ec'], accent: '#ff006e', skyline: '#f6bfd6',
  },
  {
    id: 'haunted', name: 'HAUNTED MINE', emoji: '🦇',
    sky: ['#1c0038', '#5a189a'], stars: true, moon: true,
    far: { kind: 'mountains', color: '#3c096c' }, mid: { kind: 'deadtrees', color: '#12002b' },
    ground: '#3a2a4f', track: '#ff9e00', support: '#7b2cbf', train: ['#ff6d00', '#2a0a4a'], accent: '#ff6d00', skyline: '#4a1d80',
  },
  {
    id: 'volcano', name: 'VOLCANO BLAST', emoji: '🌋',
    sky: ['#3a0717', '#e0400a'], sun: '#ffd27a',
    far: { kind: 'volcano', color: '#3d0c02' }, mid: { kind: 'rocks', color: '#5a1309' },
    ground: '#5c2a1b', track: '#ffba08', support: '#1b1b1b', train: ['#d00000', '#ffba08'], accent: '#d00000', skyline: '#7a1f10',
  },
  {
    id: 'ocean', name: 'OCEAN WAVE', emoji: '🌊',
    sky: ['#00a9d6', '#a8e8f5'], sun: '#fffbe0',
    far: { kind: 'sea', color: '#0077b6' }, mid: { kind: 'lighthouse', color: '#d62828' },
    ground: '#ffe6b0', track: '#0077b6', support: '#ffffff', train: ['#00a6d6', '#ffffff'], accent: '#0077b6', skyline: '#7fd3ea',
  },
  {
    id: 'viper', name: 'SKY VIPER', emoji: '🐍',
    sky: ['#ff7b54', '#ffd66b'], sun: '#fff3c4',
    far: { kind: 'city', color: '#8a4b6e' }, mid: { kind: 'trees', color: '#5b3458' },
    ground: '#a5b48a', track: '#2a9d8f', support: '#264653', train: ['#2a9d8f', '#e9c46a'], accent: '#2a9d8f', skyline: '#d98b74',
  },
];

export const rideAt = (index) => RIDES[((index % RIDES.length) + RIDES.length) % RIDES.length];

// Tên tàu đọc cho tự nhiên: "THUNDER LOOP" -> "Thunder Loop".
export const rideTitle = (ride) => ride.name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
