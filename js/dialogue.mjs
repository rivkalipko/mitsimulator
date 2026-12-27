// Conversation lines are fictional, session-local flavor, not student identities.
const CORRIDOR = [
  'I count the building numbers, not the steps. It makes the Infinite feel shorter.',
  'If you get turned around, follow the overhead signs to Building 7 or Building 8.',
  'The corridor is a good shortcut when the weather is doing its thing.',
  'Sometimes I stop halfway here and realize I forgot where I was going.',
  'Every time I walk through here I notice another little detail.',
  'The best conversations seem to happen between classes.'
];
const JOGGING = [
  'Just squeezing in a quick run between classes.',
  'One more lap, then I really have to study.',
  'A lap around campus clears my head better than another cup of coffee.'
];
const SEATED = [
  'Taking a little break before the next thing.',
  'This is my favorite kind of office hours: sitting outside with no agenda.',
  'A few minutes away from my laptop feels great.'
];
const RAIN = [
  'I should have packed an umbrella.',
  'The pavement looks so different in the rain.',
  'Today feels like a good day to take the indoor route.'
];
const SNOW = [
  'Campus looks a little quieter with snow on the ground.',
  'I always forget how cold it gets by the river.',
  'I think I finally understand why everyone has a winter coat.'
];
const ACTIVE = [
  'Good luck with your activity!',
  'You have got this. Keep going!',
  'I will let you get back to your challenge.'
];
const FOOD = 'Free food just got posted. Want to race me? Open Activities with J.';

// Each speaker avoids their last lines, and consecutive conversations across
// speakers are fresh as well. Histories are deliberately bounded and unsaved.
export function createDialoguePicker(general, random = Math.random) {
  const spoken = new WeakMap();
  const recent = [];
  return (speaker, { inside = false, activity = false, weather = '', jog = false, seated = false } = {}) => {
    const previous = spoken.get(speaker) || [];
    const pick = (choices) => {
      let pool = choices.filter(line => !previous.includes(line) && !recent.includes(line));
      if (!pool.length) pool = choices.filter(line => line !== previous.at(-1) && line !== recent.at(-1));
      if (!pool.length) pool = choices.filter(line => line !== previous.at(-1));
      if (!pool.length) pool = choices;
      return pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))];
    };
    let choices;
    if (activity) choices = ACTIVE;
    else if (inside) choices = CORRIDOR;
    else if (jog && random() < .65) choices = JOGGING;
    else if (seated && random() < .55) choices = SEATED;
    else if (/rain/i.test(weather) && random() < .6) choices = RAIN;
    else if (/snow/i.test(weather) && random() < .6) choices = SNOW;
    else if (random() < .18 && !previous.includes(FOOD) && !recent.includes(FOOD)) choices = [FOOD];
    else choices = general;
    const line = pick(choices);
    previous.push(line); if (previous.length > 3) previous.shift();
    spoken.set(speaker, previous);
    recent.push(line); if (recent.length > 2) recent.shift();
    return line;
  };
}
