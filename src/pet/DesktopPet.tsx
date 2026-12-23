import type {
  FormEvent,
  RefObject,
  KeyboardEvent as ReactKeyboardEvent,
  PointerEvent as ReactPointerEvent,
} from 'react';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  crackedEgg,
  egg,
  hatchingEgg,
  nudge,
  SPECIES_LABEL,
  type Mood,
} from '../assets/pet/art';
import { announce } from '../os/announce';
import { useDeviceMode } from '../os/device';
import { useDisplay } from '../os/display';
import { isOverTrash, useTrashHover } from '../os/trash';
import { Button } from '../ui/Button';
import { ContextMenu } from '../ui/ContextMenu';
import { useDrawing, useReducedMotion } from './draw';
import {
  ACTIONS,
  describeMeter,
  isFat,
  isStuffed,
  lifeText,
  METERS,
  moodOf,
  MOOD_TEXT,
  NAME_MAX,
  stageOf,
  WARN,
  type Action,
  type MeterName,
  type Pet,
  type Refusal,
  type Stage,
} from './model';
import { Pixels } from './Pixels';
import { clearOf, type Point } from './place';
import { METER_ICONS, PROPS } from './props';
import { playPetSound, userActive } from './sounds';
import {
  askGoodbye,
  setPanel,
  usePet,
  type Scene,
  type Spot,
  type Treat,
} from './store';
import styles from './DesktopPet.module.css';

// The pet lives on the desktop itself (D-040): it roams the desktop above the icons and
// below the windows, with tiny meters floating over its head. Click it (or Enter) for its
// menu: Feed, Pet, Play, Sleep, Clean Up, Stay Put, Sound, Rename, Say goodbye. Drag it onto the
// Trash to say goodbye. Snacks and balls turn up now and then: it walks over to them when
// it wants them, or drag one onto it. Its poops go in the Trash. Loaded only once there's
// a pet (OS.tsx).

/** Whole pixels per art pixel as it grows: a 16×16 creature hatches 32px tall (the size
 *  it is inside its 64px egg), is 48px as a kid and 64px grown up. */
const STAGE_SCALE: Record<Stage, number> = { baby: 2, kid: 3, grown: 4 };

/** Its sprite's size on screen: an overfed pet is two art pixels wider and one taller. */
const spriteSize = (scale: number, fat: boolean) => ({
  w: (16 + (fat ? 2 : 0)) * scale,
  h: (16 + (fat ? 1 : 0)) * scale,
});
/** The tiny meters above its head. */
const HUD_H = 30;
/** Room above its head for the details card at its tallest (a long name, a bit round). */
const CARD_H = 168;
/** The details card's width: `.card` takes it from here, to keep it on screen. */
const CARD_W = 176;
const EDGE = 8;
const LONG_PRESS_MS = 550;
const DRAG_SLOP = 4;

/** Walking speed in px a second, by mood: bouncy when happy, a shuffle when unwell. */
const SPEED: Record<Mood, number> = {
  happy: 56,
  okay: 40,
  bored: 22,
  hungry: 22,
  sleepy: 0,
  sick: 14,
  asleep: 0,
};

/** How long each action is acted out. The nap is longer. */
const ACTION_MS: Record<Action, number> = {
  feed: 1500,
  pet: 1500,
  play: 1500,
  sleep: 8000,
};

const ACTION_LABEL: Record<Action, string> = {
  feed: 'Feed',
  pet: 'Pet',
  play: 'Play',
  sleep: 'Sleep',
};

const METER_LABEL: Record<MeterName, string> = {
  hunger: 'Hunger',
  happiness: 'Happiness',
  energy: 'Energy',
  hygiene: 'Hygiene',
  health: 'Health',
};

/** What it says over its head, and what's announced. */
const DONE: Record<Action, [string, (name: string) => string]> = {
  feed: ['Yum!', (name) => `${name} munches the snack. Yum!`],
  pet: ['♥', (name) => `${name} loves that.`],
  play: ['Wheee!', (name) => `${name} chases the ball.`],
  sleep: ['Zzz…', (name) => `${name} takes a nap.`],
};

const REFUSED: Record<Refusal, [string, (name: string) => string]> = {
  tired: ['Too sleepy…', (name) => `${name} is too sleepy to play.`],
  rested: ['Not sleepy!', (name) => `${name} isn't sleepy.`],
  napping: [
    'Zzz…',
    (name) => `${name} is napping. Let it rest, or give it a pet.`,
  ],
};

/** Fed when it was already full: it eats it anyway, and it shows. */
const STUFFED: [string, (name: string) => string] = [
  'Stuffed!',
  (name) => `${name} is stuffed. Too many snacks make it round.`,
];

/** How it's described by size, for screen readers. */
const STAGE_WORD: Record<Stage, string> = {
  baby: 'baby',
  kid: 'young',
  grown: 'grown-up',
};

const HATCH_FRAMES = [400, 140, 140, 140, 140, 450, 700];

/** A snack or ball has been announced this visit: the rest turn up quietly, so screen
 *  readers aren't interrupted every minute or two. */
let treatAnnounced = false;

/** Meters that already played their warning this visit. */
const warned = new Set<MeterName>();

const random = (min: number, max: number) => min + Math.random() * (max - min);

/** What a snack or a ball is for. */
const TREAT_ACTION: Record<Treat['kind'], Action> = {
  snack: 'feed',
  ball: 'play',
};
const TREAT_LABEL: Record<Treat['kind'], string> = {
  snack: 'Snack',
  ball: 'Ball',
};
/** Close enough to eat it or bat it. */
const REACH = 16;

export default function DesktopPet() {
  const pet = usePet((s) => s.pet);
  const scene = usePet((s) => s.scene);
  const renaming = usePet((s) => s.panel === 'rename');
  const effect = usePet((s) => s.effect);
  const sound = usePet((s) => s.sound);
  const roams = usePet((s) => s.roams);
  const litter = usePet((s) => s.litter);
  const treats = usePet((s) => s.treats);
  const phone = useDeviceMode() === 'phone';
  const reduced = useReducedMotion();
  const color = useDisplay() === 'color';
  const draw = useDrawing();
  const stage: Stage = pet ? stageOf(pet) : 'kid';
  const scale = STAGE_SCALE[stage];
  const fat = !!pet && isFat(pet);
  const { w: W, h: H } = spriteSize(scale, fat);
  /** How it looked, for its goodbye wave once it's gone. */
  const look = useRef({ scale, fat });
  if (pet) look.current = { scale, fat };
  const hintId = useId();
  const poopHintId = useId();
  const treatHintId = useId();
  /** The snack or ball it's walking over to. */
  const goal = useRef<number | null>(null);
  /** Walking up to a desktop icon to sniff it (a hint that it'd eat one). */
  const sniffing = useRef(false);

  const layerRef = useRef<HTMLDivElement>(null);
  const walkerRef = useRef<HTMLDivElement>(null);
  const petRef = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  /** Where its feet are: the middle of the bottom edge of the sprite. */
  const [at, setAt] = useState<Point | null>(null);
  const [walkMs, setWalkMs] = useState(0);
  const [facing, setFacing] = useState<'left' | 'right'>('left');
  const [acting, setActing] = useState<{ action: Action; key: number } | null>(
    null,
  );
  const [caption, setCaption] = useState<{ text: string; key: number } | null>(
    null,
  );
  const [chirp, setChirp] = useState(false);
  const [lifted, setLifted] = useState<Point | null>(null);
  const [menu, setMenu] = useState<Point | null>(null);
  /** It stops for a pointer over it or keyboard focus on it, so it's easy to catch. */
  const [attended, setAttended] = useState(false);
  /** The details card shows while a pointer is over it, or it has keyboard focus. */
  const [labels, setLabels] = useState(false);
  const [hatchFrame, setHatchFrame] = useState<number | null>(null);
  const [farewell, setFarewell] = useState<{
    frame: number;
    floating: boolean;
  } | null>(null);

  // Where it may walk: anywhere on the desktop, keeping its meters on screen. Phones
  // keep it on a strip of ground under the launcher.
  const bounds = {
    minX: EDGE + W / 2,
    maxX: Math.max(EDGE + W / 2, size.w - EDGE - W / 2),
    // Room for the details card.
    minY: phone ? size.h - EDGE : EDGE + CARD_H + H,
    maxY: Math.max(EDGE + HUD_H + H, size.h - EDGE),
  };
  const clamp = useCallback(
    (p: Point): Point => ({
      x: Math.min(bounds.maxX, Math.max(bounds.minX, p.x)),
      y: Math.min(bounds.maxY, Math.max(bounds.minY, p.y)),
    }),
    [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY],
  );

  /** A spot on its ground in pixels, and back. */
  const toPoint = useCallback(
    (spot: Spot): Point => ({
      x: bounds.minX + spot.x * (bounds.maxX - bounds.minX),
      y: bounds.minY + spot.y * (bounds.maxY - bounds.minY),
    }),
    [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY],
  );
  const toSpot = useCallback(
    (p: Point): Spot => ({
      x: (p.x - bounds.minX) / Math.max(1, bounds.maxX - bounds.minX),
      y: (p.y - bounds.minY) / Math.max(1, bounds.maxY - bounds.minY),
    }),
    [bounds.minX, bounds.maxX, bounds.minY, bounds.maxY],
  );

  useLayoutEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;
    const measure = () =>
      setSize({ w: layer.clientWidth, h: layer.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(layer);
    return () => observer.disconnect();
  }, []);

  // Where it starts: where it hatched, or near the Trash on a new visit; and back on
  // screen if the window shrinks.
  useEffect(() => {
    if (size.w === 0) return;
    setAt((current) => clamp(current ?? { x: size.w - 140, y: size.h - EDGE }));
  }, [size, clamp]);

  // Where it is, so its next poop lands beside it.
  useEffect(() => {
    if (at && size.w > 0) usePet.setState({ where: toSpot(at) });
  }, [at, size.w, toSpot]);

  /** Moves a new snack or ball clear of the pet, wherever the pet is by then. */
  const landing = useRef((spot: Spot) => spot);
  useEffect(() => {
    landing.current = (spot) =>
      at
        ? toSpot(
            clearOf(
              toPoint(spot),
              at,
              { w: W, h: H },
              bounds.minX,
              bounds.maxX,
            ),
          )
        : spot;
  }, [at, W, H, toPoint, toSpot, bounds.minX, bounds.maxX]);

  // Now and then a snack or a ball turns up (one of each at most), left of the icons.
  useEffect(() => {
    let timer: number;
    const schedule = (ms: number) => {
      timer = window.setTimeout(() => {
        const state = usePet.getState();
        if (
          state.pet &&
          !state.scene &&
          document.visibilityState === 'visible' &&
          state.treats.length < 2
        ) {
          const have = state.treats.map((t) => t.kind);
          const kinds = (['snack', 'ball'] as const).filter(
            (kind) => !have.includes(kind),
          );
          const kind = kinds[Math.floor(Math.random() * kinds.length)]!;
          state.addTreat(
            kind,
            landing.current({ x: random(0.05, 0.8), y: random(0.15, 1) }),
          );
          if (!treatAnnounced) {
            treatAnnounced = true;
            announce(`A ${kind} turned up on the desktop.`);
          }
        }
        schedule(random(60_000, 150_000));
      }, ms);
    };
    schedule(random(15_000, 30_000));
    return () => window.clearTimeout(timer);
  }, []);

  const napping = !!pet?.napping || acting?.action === 'sleep';
  const mood: Mood | null = pet ? (napping ? 'asleep' : moodOf(pet)) : null;

  /** Stop where it is now, mid-walk. */
  const halt = useCallback(() => {
    const el = walkerRef.current;
    if (el && walkMs > 0) {
      const style = getComputedStyle(el);
      setAt({
        x: parseFloat(style.left) + W / 2,
        y: parseFloat(style.top) + HUD_H + H,
      });
    }
    setWalkMs(0);
  }, [walkMs, W, H]);

  // Wander: now and then walk somewhere new, at a pace that suits its mood.
  const still =
    !pet ||
    !roams ||
    reduced ||
    renaming ||
    menu !== null ||
    attended ||
    lifted !== null ||
    acting !== null ||
    scene !== null ||
    at === null;
  const [beat, setBeat] = useState(0);
  useEffect(() => {
    if (still || !mood || !at) return;
    const speed = SPEED[mood];
    if (speed === 0) return;
    const timer = window.setTimeout(
      () => {
        if (walkMs > 0) {
          setWalkMs(0); // arrived: stand a moment
          const treat = usePet
            .getState()
            .treats.find((t) => t.id === goal.current);
          goal.current = null;
          if (treat) giveTreat(treat);
          if (sniffing.current) {
            sniffing.current = false;
            setCaption({ text: 'Sniff… ?', key: Date.now() });
          }
          return;
        }
        // Something it wants on the desktop: off it goes.
        const wanted = wantedTreat();
        if (wanted) {
          const spot = clamp(toPoint(wanted));
          const distance = Math.hypot(spot.x - at.x, spot.y - at.y);
          if (distance < REACH) {
            giveTreat(wanted);
            return;
          }
          goal.current = wanted.id;
          if (Math.abs(spot.x - at.x) > 4) {
            setFacing(spot.x > at.x ? 'right' : 'left');
          }
          setWalkMs(Math.round((distance / (speed * 1.5)) * 1000));
          setAt(spot);
          return;
        }
        // Now and then, wander up to a desktop icon and sniff it.
        const icon = !phone && Math.random() < 0.12 ? iconToSniff() : null;
        if (icon) {
          const distance = Math.hypot(icon.x - at.x, icon.y - at.y);
          if (distance >= 24) {
            sniffing.current = true;
            setFacing(icon.x > at.x ? 'right' : 'left');
            setWalkMs(Math.round((distance / speed) * 1000));
            setAt(icon);
            return;
          }
        }
        if (Math.random() < 0.3) {
          setBeat((b) => b + 1); // stay put a while longer
          return;
        }
        // Mostly short strolls, sometimes a long trek.
        const reach = Math.random() < 0.25 ? 600 : 220;
        const target = clamp({
          x: at.x + random(-reach, reach),
          y: at.y + random(-reach, reach) * 0.6,
        });
        const distance = Math.hypot(target.x - at.x, target.y - at.y);
        if (distance < 24) {
          setBeat((b) => b + 1);
          return;
        }
        if (Math.abs(target.x - at.x) > 4) {
          setFacing(target.x > at.x ? 'right' : 'left');
        }
        setWalkMs(Math.round((distance / speed) * 1000));
        setAt(target);
      },
      walkMs > 0 ? walkMs : random(1200, 4500),
    );
    return () => window.clearTimeout(timer);
    // giveTreat and wantedTreat read the latest state when they run.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still, mood, at, walkMs, beat, clamp, toPoint]);

  // A menu, a drag or an action: stop where it is.
  useEffect(() => {
    if (still) halt();
    // Only when it becomes still.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // Act out the last action.
  useEffect(() => {
    if (!effect) return;
    setActing(effect);
    if (effect.caption) setCaption({ text: effect.caption, key: effect.key });
    const timer = window.setTimeout(
      () => setActing(null),
      ACTION_MS[effect.action],
    );
    return () => window.clearTimeout(timer);
  }, [effect]);

  // What the shell has it say (turning down a desktop icon).
  const say = usePet((s) => s.say);
  useEffect(() => {
    if (say) setCaption(say);
  }, [say]);

  // Captions fade after a moment.
  useEffect(() => {
    if (!caption) return;
    const timer = window.setTimeout(() => setCaption(null), 2200);
    return () => window.clearTimeout(timer);
  }, [caption]);

  // Its details are up to date whenever they open: after the computer has slept, the
  // minute clock (usePetClock) can be behind.
  const detailsOpen = labels || menu !== null;
  useEffect(() => {
    if (detailsOpen) usePet.getState().tick();
  }, [detailsOpen]);

  // A low meter plays a gentle warning once per visit (its tiny icon blinks).
  useEffect(() => {
    if (!pet) return;
    for (const meter of METERS) {
      if (pet[meter] >= WARN) {
        warned.delete(meter);
      } else if (!warned.has(meter)) {
        warned.add(meter);
        if (userActive()) playPetSound('low', pet.species);
      }
    }
  }, [pet]);

  // Now and then, when it's content, a little chirp and a note over its head.
  useEffect(() => {
    let timer: number;
    const schedule = () => {
      timer = window.setTimeout(
        () => {
          const current = usePet.getState().pet;
          if (
            current &&
            moodOf(current) === 'happy' &&
            document.visibilityState === 'visible' &&
            userActive()
          ) {
            setChirp(true);
            playPetSound('chirp', current.species);
            window.setTimeout(() => setChirp(false), 1500);
          }
          schedule();
        },
        random(60_000, 180_000),
      );
    };
    schedule();
    return () => window.clearTimeout(timer);
  }, []);

  // Hatch: the egg wobbles, cracks, and the pet steps out. Reduced motion skips to the pet.
  useEffect(() => {
    if (scene?.kind !== 'hatch' || size.w === 0) return;
    setAt(clamp({ x: scene.x, y: scene.y }));
    setFacing('left');
    const finish = () => {
      setHatchFrame(null);
      usePet.setState({ scene: null });
      // The egg icon it hatched from is gone; keep the keyboard with the pet.
      if (scene.focus) {
        window.requestAnimationFrame(() => petRef.current?.focus());
      }
    };
    if (reduced) {
      playPetSound('hatch', scene.species);
      finish();
      return;
    }
    const timers: number[] = [];
    let t = 0;
    HATCH_FRAMES.forEach((ms, frame) => {
      timers.push(
        window.setTimeout(() => {
          setHatchFrame(frame);
          if (frame === 5) playPetSound('hatch', scene.species);
        }, t),
      );
      t += ms;
    });
    timers.push(window.setTimeout(finish, t));
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // Once per hatch, once the desktop is measured.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, size.w === 0]);

  // Goodbye: it waves its little hand, then floats up and away.
  useEffect(() => {
    if (scene?.kind !== 'farewell') return;
    const { departed } = scene;
    const waves = reduced ? 1 : 6;
    const timers: number[] = [];
    playPetSound('goodbye', departed.species);
    for (let frame = 0; frame < waves; frame++) {
      timers.push(
        window.setTimeout(
          () => setFarewell({ frame, floating: false }),
          frame * 250,
        ),
      );
    }
    const floatAt = reduced ? 700 : waves * 250;
    timers.push(
      window.setTimeout(
        () => setFarewell({ frame: 0, floating: true }),
        floatAt,
      ),
      window.setTimeout(
        () => {
          setFarewell(null);
          usePet.setState({ scene: null });
          announce(`${departed.name} floated off. Bye, ${departed.name}!`);
        },
        floatAt + (reduced ? 500 : 1600),
      ),
    );
    return () => timers.forEach((timer) => window.clearTimeout(timer));
    // Once per goodbye.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene]);

  // Dragging it: pick it up and carry it; over the Trash, the Trash lights up.
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    moved: boolean;
    timer: number | null;
  } | null>(null);
  const suppressClick = useRef(false);

  // A pointer resting over it holds it still, but only while it's moving: one left
  // parked there (say, after hatching under it) lets it wander off again.
  const hoverTimer = useRef<number | null>(null);
  const noticePointer = () => {
    setAttended(true);
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null;
      if (document.activeElement !== petRef.current) setAttended(false);
    }, 3000);
  };
  useEffect(
    () => () => {
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
    },
    [],
  );

  const layerPoint = (event: { clientX: number; clientY: number }) => {
    const r = layerRef.current?.getBoundingClientRect();
    return r
      ? { x: event.clientX - r.left, y: event.clientY - r.top }
      : { x: 0, y: 0 };
  };

  const openMenuAt = (clientX: number, clientY: number) => {
    halt();
    setMenu({ x: clientX, y: clientY });
  };

  const openMenuBeside = () => {
    const r = petRef.current?.getBoundingClientRect();
    if (r) openMenuAt(r.right, r.top);
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    const touch = event.pointerType === 'touch';
    // Keep the pointer's moves even when a quick drag leaves the sprite at once.
    if (!phone) event.currentTarget.setPointerCapture(event.pointerId);
    press.current = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      moved: false,
      timer: touch
        ? window.setTimeout(() => {
            press.current = null;
            suppressClick.current = true;
            openMenuAt(event.clientX, event.clientY);
          }, LONG_PRESS_MS)
        : null,
    };
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType !== 'touch') noticePointer();
    const p = press.current;
    if (!p || p.id !== event.pointerId) return;
    if (!p.moved) {
      if (Math.hypot(event.clientX - p.x, event.clientY - p.y) < DRAG_SLOP) {
        return;
      }
      if (p.timer !== null) window.clearTimeout(p.timer);
      p.timer = null;
      // Phones keep it on its strip, under the launcher.
      if (phone) {
        press.current = null;
        return;
      }
      p.moved = true;
      halt();
    }
    setLifted(layerPoint(event));
    const over = isOverTrash(event.clientX, event.clientY);
    const hover = useTrashHover.getState().windowId;
    if (over && hover !== 'pet') useTrashHover.setState({ windowId: 'pet' });
    if (!over && hover === 'pet') useTrashHover.setState({ windowId: null });
  };

  const endPress = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.id !== event.pointerId) return;
    if (p.timer !== null) window.clearTimeout(p.timer);
    if (!p.moved) return;
    suppressClick.current = true;
    const dropped = layerPoint(event);
    const overTrash =
      event.type === 'pointerup' && isOverTrash(event.clientX, event.clientY);
    useTrashHover.setState({ windowId: null });
    setLifted(null);
    if (overTrash) {
      askGoodbye(); // it stays where it was picked up
      return;
    }
    // Put down where it was dropped.
    setAt(clamp({ x: dropped.x, y: dropped.y + H / 2 }));
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (
      event.key === 'ContextMenu' ||
      (event.key === 'F10' && event.shiftKey)
    ) {
      event.preventDefault();
      openMenuBeside();
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      askGoodbye();
    }
  };

  const doAction = (current: Pet, action: Action) => {
    usePet.getState().tick();
    const stuffed = isStuffed(usePet.getState().pet ?? current, action);
    const refused = usePet.getState().act(action);
    const [short, long] = refused
      ? REFUSED[refused]
      : stuffed
        ? STUFFED
        : DONE[action];
    setCaption({ text: short, key: Date.now() });
    announce(long(current.name));
    if (!refused) playPetSound(action, current.species);
    return refused;
  };

  /** A spot beside a desktop icon it could eat (not the Trash or the egg). */
  const iconToSniff = (): Point | null => {
    const layer = layerRef.current?.getBoundingClientRect();
    if (!layer) return null;
    const icons = [
      ...document.querySelectorAll<HTMLElement>(
        '[role="listbox"][aria-label="Desktop"] [role="option"]',
      ),
    ].filter((el) => el.dataset.id !== 'trash' && el.dataset.id !== 'pet-egg');
    const icon = icons[Math.floor(Math.random() * icons.length)];
    if (!icon) return null;
    const r = icon.getBoundingClientRect();
    // Stand just left of it, feet level with the bottom of its picture.
    return clamp({
      x: r.left - layer.left - W / 2,
      y: r.top - layer.top + 44,
    });
  };

  /** A snack or ball it would go for right now. */
  const wantedTreat = (): Treat | undefined => {
    const { pet: current, treats: all } = usePet.getState();
    if (!current || current.napping) return undefined;
    return all.find((t) =>
      t.kind === 'snack'
        ? current.hunger < 85
        : current.happiness < 90 && current.energy >= 20,
    );
  };

  /** Eat the snack or play with the ball; it stays put if it isn't wanted. */
  const giveTreat = (treat: Treat) => {
    const current = usePet.getState().pet;
    if (!current) return;
    if (!doAction(current, TREAT_ACTION[treat.kind])) {
      usePet.getState().removeTreat(treat.id);
    }
  };

  const cleanUp = (id?: number) => {
    const current = usePet.getState().pet;
    if (!current) return;
    usePet.getState().clean(id);
    playPetSound('clean', current.species);
    const left = usePet.getState().litter.length;
    announce(
      left > 0
        ? `In the Trash. ${left} more to go.`
        : `All clean! ${current.name} feels fresh.`,
    );
  };

  /** Is this point (in the viewport) on the pet? */
  const overPet = (clientX: number, clientY: number) => {
    const r = petRef.current?.getBoundingClientRect();
    return (
      !!r &&
      clientX > r.left - REACH &&
      clientX < r.right + REACH &&
      clientY > r.top - REACH &&
      clientY < r.bottom + REACH
    );
  };

  const renderScene = (current: Scene) => {
    const spot = at ?? { x: 0, y: 0 };
    if (current.kind === 'hatch') {
      if (hatchFrame === null) return null;
      const shell = egg(current.variant, color);
      const rows =
        hatchFrame === 0
          ? shell
          : hatchFrame <= 4
            ? nudge(shell, hatchFrame % 2 === 1 ? -1 : 1)
            : hatchFrame === 5
              ? crackedEgg(shell)
              : hatchingEgg(shell, draw(current.species, 'happy'));
      return (
        <div
          className={styles.scene}
          style={{ left: spot.x - 32, top: spot.y - 64 }}
          aria-hidden="true"
        >
          <Pixels rows={rows} scale={2} />
        </div>
      );
    }
    if (!farewell) return null;
    const was = spriteSize(look.current.scale, look.current.fat);
    return (
      <div
        className={`${styles.scene} ${farewell.floating ? styles.floatAway : ''}`}
        style={{ left: spot.x - was.w / 2, top: spot.y - was.h }}
        aria-hidden="true"
      >
        <Pixels
          rows={draw(
            current.departed.species,
            'happy',
            farewell.frame % 2 === 0,
            look.current.fat,
          )}
          scale={look.current.scale}
        />
      </div>
    );
  };

  const showPet = pet && mood && !scene && at;
  const description =
    pet && mood
      ? `${pet.name} the ${STAGE_WORD[stage]} ${SPECIES_LABEL[pet.species]}${
          fat ? ', a bit round' : ''
        }, ${
          mood === 'asleep'
            ? 'asleep'
            : MOOD_TEXT[mood].replace(/^(is|feels) /, '').replace('.', '')
        }`
      : '';

  const anim = lifted
    ? styles.liftedAnim
    : acting
      ? styles[`${acting.action}Anim`]
      : walkMs > 0
        ? styles.walkAnim
        : mood === 'asleep' || !roams
          ? undefined
          : styles.idleAnim;

  // The walker's top-left corner: meters, then the sprite.
  const corner = lifted
    ? { x: lifted.x - W / 2, y: lifted.y - H / 2 - HUD_H }
    : at
      ? { x: at.x - W / 2, y: at.y - H - HUD_H }
      : null;

  // The details card is centred over its head, but slides along to stay on screen.
  const cardLeft = corner
    ? Math.max(
        EDGE,
        Math.min(size.w - EDGE - CARD_W, corner.x + (W - CARD_W) / 2),
      ) - corner.x
    : 0;
  const walking = walkMs > 0 && !reduced && !lifted;

  return (
    <>
      <div
        ref={layerRef}
        className={styles.layer}
        data-phone={phone || undefined}
      >
        {scene && renderScene(scene)}

        {showPet && corner && (
          <div
            ref={walkerRef}
            className={styles.walker}
            data-lifted={lifted ? '' : undefined}
            data-stage={stage}
            style={{
              left: corner.x,
              top: corner.y,
              ['--pet-w' as string]: `${W}px`,
              ['--pet-h' as string]: `${H}px`,
              transition: walking
                ? `left ${walkMs}ms linear, top ${walkMs}ms linear`
                : 'none',
            }}
          >
            <span className={styles.hud} aria-hidden="true">
              {labels && !menu && !renaming && (
                <span
                  className={styles.card}
                  style={{
                    left: cardLeft,
                    width: CARD_W,
                    transition: walking ? `left ${walkMs}ms linear` : 'none',
                  }}
                >
                  <Details pet={pet} color={color} />
                </span>
              )}
            </span>
            <button
              ref={petRef}
              data-desktop-pet
              type="button"
              className={styles.pet}
              aria-label={description}
              aria-describedby={hintId}
              aria-haspopup="menu"
              aria-expanded={menu !== null}
              onClick={() => {
                if (suppressClick.current) {
                  suppressClick.current = false;
                  return;
                }
                if (menu) setMenu(null);
                else openMenuBeside();
              }}
              onPointerEnter={(event) => {
                if (event.pointerType !== 'mouse') return;
                setLabels(true);
                // It may have walked under a pointer that isn't moving: stop, so the
                // card opens where it is and not for where it was heading.
                noticePointer();
              }}
              onPointerLeave={() => {
                setLabels(false);
                if (document.activeElement !== petRef.current) {
                  setAttended(false);
                }
              }}
              onFocus={(event) => {
                setAttended(true);
                // From the keyboard (a click keeps them to the hover).
                if (event.currentTarget.matches(':focus-visible')) {
                  setLabels(true);
                }
              }}
              onBlur={() => {
                setAttended(false);
                setLabels(false);
              }}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={endPress}
              onPointerCancel={endPress}
              onContextMenu={(event) => {
                event.preventDefault();
                if (suppressClick.current) return;
                openMenuAt(event.clientX, event.clientY);
              }}
              onKeyDown={onKeyDown}
            >
              <span
                key={`act-${acting?.key ?? 'idle'}-${walkMs > 0}`}
                className={`${styles.sprite} ${anim ?? ''}`}
                data-facing={facing}
              >
                <Pixels
                  rows={draw(pet.species, mood, false, fat)}
                  scale={scale}
                />
              </span>
              {acting && acting.action !== 'sleep' && (
                <Prop key={`prop-${acting.key}`} action={acting.action} />
              )}
            </button>
            {(caption || mood === 'asleep' || chirp) && (
              <span
                key={caption?.key ?? mood}
                className={styles.caption}
                aria-hidden="true"
              >
                {caption ? (
                  caption.text
                ) : mood === 'asleep' ? (
                  'Zzz'
                ) : (
                  <Pixels rows={PROPS.note.rows} scale={2} />
                )}
              </span>
            )}
            {renaming && (
              <Rename pet={pet} onDone={() => setPanel(null)} petRef={petRef} />
            )}
          </div>
        )}
        {showPet &&
          litter.map((poop) => (
            <Item
              key={`poop-${poop.id}`}
              art={PROPS.poop}
              scale={3}
              label="Poop"
              hintId={poopHintId}
              at={toPoint(poop)}
              color={color}
              phone={phone}
              trash
              onActivate={() => cleanUp(poop.id)}
              onMouseClick={() => announce('Drag it to the Trash.')}
              onDrop={(clientX, clientY, point) => {
                if (isOverTrash(clientX, clientY)) cleanUp(poop.id);
                else usePet.getState().moveItem(poop.id, toSpot(clamp(point)));
              }}
            />
          ))}
        {showPet &&
          treats.map((treat) => (
            <Item
              key={`treat-${treat.id}`}
              art={treat.kind === 'snack' ? PROPS.snack : PROPS.ball}
              scale={treat.kind === 'snack' ? 4 : 3}
              label={TREAT_LABEL[treat.kind]}
              hintId={treatHintId}
              at={toPoint(treat)}
              color={color}
              phone={phone}
              onActivate={() => giveTreat(treat)}
              onDrop={(clientX, clientY, point) => {
                if (overPet(clientX, clientY)) giveTreat(treat);
                else usePet.getState().moveItem(treat.id, toSpot(clamp(point)));
              }}
            />
          ))}
        {showPet && litter.length > 0 && (
          <span id={poopHintId} className="visually-hidden">
            Drag it to the Trash, or press Delete.
          </span>
        )}
        {showPet && treats.length > 0 && (
          <span id={treatHintId} className="visually-hidden">
            Press Enter to give it to {pet.name}, or drag it onto {pet.name}.
          </span>
        )}
        {showPet && (
          <span id={hintId} className="visually-hidden">
            {METERS.map(
              (meter) =>
                `${METER_LABEL[meter]} ${describeMeter(meter, pet[meter])}. `,
            )}
            {litter.length > 0 &&
              `${litter.length === 1 ? 'A poop needs' : `${litter.length} poops need`} cleaning up. `}
            {lifeText(pet, Date.now())}. Press Enter to look after {pet.name}.
          </span>
        )}
      </div>

      {menu && pet && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          label={pet.name}
          headerBeside
          header={<Details pet={pet} color={color} />}
          onClose={() => setMenu(null)}
          items={[
            ...ACTIONS.map((action) => ({
              id: action,
              label: ACTION_LABEL[action],
              icon: <MenuIcon art={ACTION_ICON[action]} color={color} />,
              onSelect: () => doAction(pet, action),
            })),
            ...(litter.length > 0
              ? [
                  {
                    id: 'clean',
                    label: 'Clean Up',
                    icon: <MenuIcon art={METER_ICONS.hygiene} color={color} />,
                    onSelect: () => cleanUp(),
                  },
                ]
              : []),
            {
              id: 'roam',
              label: roams ? 'Stay Put' : 'Roam Around',
              onSelect: () => {
                usePet.getState().setRoams(!roams);
                announce(
                  roams
                    ? `${pet.name} will stay put.`
                    : `${pet.name} is off to roam.`,
                );
              },
            },
            {
              id: 'sound',
              label: sound ? 'Turn Sound Off' : 'Turn Sound On',
              onSelect: () => {
                usePet.getState().setSound(!sound);
                announce(`${pet.name}'s sounds ${sound ? 'off' : 'on'}`);
              },
            },
            {
              id: 'rename',
              label: 'Rename…',
              onSelect: () => setPanel('rename'),
            },
            { id: 'goodbye', label: 'Say goodbye…', onSelect: askGoodbye },
          ]}
        />
      )}
    </>
  );
}

/** The picture beside each care action in its menu: the meter it fills (the ball for
 *  Play, as the heart is Pet's), so the menu matches the meters over its head. */
const ACTION_ICON: Record<Action, { color: string; rows: readonly string[] }> =
  {
    feed: METER_ICONS.hunger,
    pet: METER_ICONS.happiness,
    play: PROPS.ball,
    sleep: METER_ICONS.energy,
  };

/** In the 1-bit look it takes the text colour, so it inverts with the highlight. */
function MenuIcon({
  art,
  color,
}: {
  art: { color: string; rows: readonly string[] };
  color: boolean;
}) {
  return (
    <Pixels
      rows={art.rows}
      scale={2}
      tint={color ? art.color : 'currentColor'}
    />
  );
}

/** Its name, stage and age, then its meters: on the card over its head and at the top of
 *  its menu. */
function Details({ pet, color }: { pet: Pet; color: boolean }) {
  return (
    <>
      <span className={styles.life}>
        {pet.name}, {lifeText(pet, pet.updated)}
        {isFat(pet) ? ', a bit round' : ''}
      </span>
      <Meters pet={pet} color={color} />
    </>
  );
}

/** An icon, a name and a short bar for each meter. */
function Meters({ pet, color }: { pet: Pet; color: boolean }) {
  return (
    <span className={styles.meters}>
      {METERS.map((meter) => {
        const value = Math.round(pet[meter]);
        return (
          <span
            key={meter}
            className={styles.meter}
            data-meter={meter}
            data-low={value < WARN || undefined}
          >
            <MeterIcon meter={meter} color={color} />
            <span className={styles.meterLabel}>{METER_LABEL[meter]}</span>
            <span className={styles.bar}>
              <span
                className={styles.fill}
                style={{ width: `${tick(value) * 10}%` }}
              />
            </span>
          </span>
        );
      })}
    </span>
  );
}

/** A bar shows its meter in tenths. */
const tick = (value: number) => Math.ceil(Math.round(value) / 10);

function MeterIcon({ meter, color }: { meter: MeterName; color: boolean }) {
  const icon = METER_ICONS[meter];
  return (
    <Pixels
      rows={icon.rows}
      scale={2}
      tint={color ? icon.color : undefined}
      className={styles.meterIcon}
    />
  );
}

/** A poop, snack or ball on the desktop: a button you can drag, or press. */
function Item({
  art,
  scale,
  label,
  hintId,
  at,
  color,
  phone,
  trash = false,
  onActivate,
  onMouseClick,
  onDrop,
}: {
  art: { color: string; rows: readonly string[] };
  scale: number;
  label: string;
  hintId: string;
  /** The middle of its bottom edge, in the layer. */
  at: Point;
  color: boolean;
  phone: boolean;
  /** It goes in the Trash: light the Trash up while it's over it. */
  trash?: boolean;
  onActivate: () => void;
  /** A mouse click (otherwise a click is onActivate). */
  onMouseClick?: () => void;
  onDrop: (clientX: number, clientY: number, point: Point) => void;
}) {
  const width = art.rows[0]!.length * scale;
  const height = art.rows.length * scale;
  const [offset, setOffset] = useState<Point | null>(null);
  const press = useRef<{
    id: number;
    x: number;
    y: number;
    moved: boolean;
  } | null>(null);
  const pointerType = useRef('');
  const suppressClick = useRef(false);

  const end = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const p = press.current;
    press.current = null;
    if (!p || p.id !== event.pointerId || !p.moved) return;
    suppressClick.current = true;
    const dx = event.clientX - p.x;
    const dy = event.clientY - p.y;
    setOffset(null);
    if (trash) useTrashHover.setState({ windowId: null });
    if (event.type === 'pointerup') {
      onDrop(event.clientX, event.clientY, { x: at.x + dx, y: at.y + dy });
    }
  };

  return (
    <button
      type="button"
      className={styles.item}
      data-lifted={offset ? '' : undefined}
      aria-label={label}
      aria-describedby={hintId}
      style={{
        left: at.x - width / 2 + (offset?.x ?? 0),
        top: at.y - height + (offset?.y ?? 0),
      }}
      onPointerDown={(event) => {
        pointerType.current = event.pointerType;
        if (event.button !== 0 || phone) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        press.current = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          moved: false,
        };
      }}
      onPointerMove={(event) => {
        const p = press.current;
        if (!p || p.id !== event.pointerId) return;
        const dx = event.clientX - p.x;
        const dy = event.clientY - p.y;
        if (!p.moved && Math.hypot(dx, dy) < DRAG_SLOP) return;
        p.moved = true;
        setOffset({ x: dx, y: dy });
        if (trash) {
          const over = isOverTrash(event.clientX, event.clientY);
          const hover = useTrashHover.getState().windowId;
          if (over && hover !== 'pet-item') {
            useTrashHover.setState({ windowId: 'pet-item' });
          }
          if (!over && hover === 'pet-item') {
            useTrashHover.setState({ windowId: null });
          }
        }
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onClick={(event) => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        // A click from the keyboard has no pointer behind it.
        if (
          onMouseClick &&
          event.detail > 0 &&
          pointerType.current === 'mouse'
        ) {
          onMouseClick();
          return;
        }
        onActivate();
      }}
      onKeyDown={(event) => {
        if (trash && (event.key === 'Delete' || event.key === 'Backspace')) {
          event.preventDefault();
          onActivate();
        }
      }}
    >
      <Pixels
        rows={art.rows}
        scale={scale}
        tint={color ? art.color : undefined}
      />
    </button>
  );
}

function Prop({ action }: { action: Exclude<Action, 'sleep'> }) {
  const color = useDisplay() === 'color';
  const prop =
    action === 'feed'
      ? PROPS.snack
      : action === 'pet'
        ? PROPS.heart
        : PROPS.ball;
  return (
    <span
      className={`${styles.prop} ${styles[`${action}Prop`]}`}
      aria-hidden="true"
    >
      <Pixels
        rows={prop.rows}
        scale={3}
        tint={color ? prop.color : undefined}
      />
    </span>
  );
}

/** A tiny form over its head to give it a new name. */
function Rename({
  pet,
  onDone,
  petRef,
}: {
  pet: Pet;
  onDone: () => void;
  petRef: RefObject<HTMLButtonElement | null>;
}) {
  const [name, setName] = useState(pet.name);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  useEffect(() => {
    inputRef.current?.focus();
    inputRef.current?.select();
  }, []);
  const done = () => {
    onDone();
    petRef.current?.focus();
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (name.trim()) {
      usePet.getState().rename(name);
      announce(`Renamed to ${usePet.getState().pet?.name ?? name}`);
    }
    done();
  };
  return (
    <form
      role="dialog"
      aria-labelledby={titleId}
      className={styles.rename}
      onSubmit={submit}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopPropagation();
          done();
        }
      }}
    >
      <span id={titleId} className="visually-hidden">
        Rename {pet.name}
      </span>
      <label className={styles.renameLabel}>
        Name
        <input
          ref={inputRef}
          className={styles.input}
          value={name}
          maxLength={NAME_MAX}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <span className={styles.renameButtons}>
        <Button onClick={done}>Cancel</Button>
        <Button type="submit" isDefault>
          Save
        </Button>
      </span>
    </form>
  );
}
