// Lời thoại tiếng Anh của ba giọng:
//   pa        - loa phát thanh toàn công viên (có chuông "ding dong", tiếng loa vọng như loa phường)
//   attendant - nhân viên quầy soát vé, nói trực tiếp, không qua loa
//   station   - người điều khiển tàu, nói qua loa nhỏ ở sân ga
// {ride}, {park}, {station}, {seconds} là giá trị cố định nên câu được tạo sẵn lúc bật server.
// {name}, {minutes} thay đổi theo người chơi nên tạo khi cần rồi để dành trong data/tts.
export const LINES = {
  boardingOpen: {
    channel: 'pa',
    texts: [
      'Attention please. {ride} is now boarding at Station {station}.',
      'Ladies and gentlemen, {ride} is now boarding at Station {station}. Please have your tickets ready.',
    ],
  },
  longerTrain: {
    channel: 'pa',
    texts: [
      'Due to high demand, we are adding another car to the train. Thank you for riding with us.',
      'Good news, riders. Another car has been added to the train.',
    ],
  },
  finalCall: { channel: 'pa', texts: ['Final boarding call for {ride}. The train departs in {seconds} seconds.'] },
  testRun: { channel: 'pa', texts: ['Attention please. {ride} is performing a short test run. Thank you for your patience.'] },
  welcomeBack: {
    channel: 'pa',
    texts: [
      'Welcome back to the station. Your ride photo is now ready at the photo booth.',
      'Welcome back, riders. Please collect your ride photo on your way out.',
    ],
  },
  topRider: {
    channel: 'pa',
    texts: ["Today's top rider on {ride} is {name}. Thank you for riding with us!", 'A big round of applause for our top rider, {name}!'],
  },
  follow: { channel: 'pa', texts: ['A big thank you to {name} for following {park}!', 'Thank you {name} for the follow, and enjoy your day at {park}!'] },
  followAnon: { channel: 'pa', texts: ['Thank you for following {park}!'] },
  share: { channel: 'pa', texts: ['Thank you {name} for sharing {park} with your friends!'] },
  shareAnon: { channel: 'pa', texts: ['Thank you for sharing {park} with your friends!'] },
  royal: { channel: 'pa', texts: ['Ladies and gentlemen, please welcome our royal VIP, {name}!'] },
  royalAnon: { channel: 'pa', texts: ['Ladies and gentlemen, please welcome our royal VIP!'] },
  lineFull: { channel: 'pa', texts: ['Our line is currently full. Please join again after the next train departs.'] },
  waitTime: { channel: 'pa', texts: ['The current standby wait time is about {minutes} minutes.'] },
  idle: {
    channel: 'pa',
    texts: [
      'Welcome to {park}. Every guest who enters the park joins the line automatically.',
      'Want to ride again? Simply leave a comment to get back in line.',
      'Guests with a VIP pass, please use the gold lane on the right.',
      'For your safety, please store all loose articles before boarding.',
      'Please remember to stay hydrated, and enjoy the shade between rides.',
      'Collect a stamp for every ride you complete. Can you fill your park passport?',
      'The lost and found is located next to the main entrance.',
      'Please tap the screen to cheer for our riders.',
      'Children must be accompanied by an adult at all times. Thank you.',
    ],
  },

  safety: {
    channel: 'station',
    texts: [
      'Please keep your hands, arms, feet and legs inside the vehicle at all times.',
      'Please remain seated, with your lap bar down, until the train comes to a complete stop.',
    ],
  },
  dispatch: { channel: 'station', texts: ['All clear! Three, two, one. Enjoy your ride!', 'Clear to dispatch. Have a great ride, everyone!'] },
  testDispatch: { channel: 'station', texts: ['Test run. Clear the platform, please.'] },
  unload: { channel: 'station', texts: ['Welcome back! Please raise your lap bar, and exit to your left.'] },

  nextGuest: { channel: 'attendant', texts: ['Next guest, please!', 'Next in line, please.', 'Ticket, please.'] },
  greet: { channel: 'attendant', texts: ['Hi {name}!', 'Welcome, {name}!', 'Thank you, {name}!', 'Hello {name}, welcome aboard!'] },
  greetAnon: { channel: 'attendant', texts: ['Welcome aboard!', 'Thank you, welcome aboard!'] },
  seat: { channel: 'attendant', texts: ['Car {car}, row {row}. Enjoy your ride!', "You're in car {car}, row {row}. Have fun!"] },
  frontRow: { channel: 'attendant', texts: ['Front row, car one! Enjoy the view!', "You've got the front row. Enjoy!"] },
  vipGreet: { channel: 'attendant', texts: ['VIP guest, right this way! Welcome, {name}!', 'Welcome to the VIP lane, {name}!'] },
  vipGreetAnon: { channel: 'attendant', texts: ['VIP guest, right this way!'] },
  upgrade: { channel: 'attendant', texts: ['Seat upgrade for {name}!'] },
  upgradeAnon: { channel: 'attendant', texts: ['Seat upgrade!'] },
};

export function fill(template, vars = {}) {
  return String(template).replace(/\{(\w+)\}/g, (slot, key) => (vars[key] != null ? String(vars[key]) : slot));
}

// Mọi câu không có {name}/{minutes}: tạo sẵn lúc bật server. order: tàu đang chạy trước để có giọng ngay.
export function staticLines({ rides, park, station, seconds, maxCars, rows }) {
  const out = [];
  const add = (key, vars = {}) => {
    for (const text of LINES[key].texts) {
      const line = fill(text, { park, station, seconds, ...vars });
      if (!/\{\w+\}/.test(line)) out.push({ channel: LINES[key].channel, text: line });
    }
  };
  for (const key of ['nextGuest', 'greetAnon', 'frontRow', 'vipGreetAnon', 'upgradeAnon', 'safety', 'dispatch', 'testDispatch', 'unload', 'longerTrain', 'welcomeBack', 'followAnon', 'shareAnon', 'royalAnon', 'lineFull', 'idle']) add(key);
  for (let car = 1; car <= maxCars; car++) for (let row = 1; row <= rows; row++) add('seat', { car, row });
  for (const ride of rides) for (const key of ['boardingOpen', 'finalCall', 'testRun']) add(key, { ride });
  return out;
}
