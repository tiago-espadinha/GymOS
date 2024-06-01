import type { ComponentProps } from 'react';
import './Button.css';

/**
 * One button, three shapes (`kind`), each with its own tones:
 *
 * primary: the 72 action, full width.
 *   light: white fill, black text, for use on a black screen (inside a session).
 *   dark: black fill, accent text, for use on an accent block.
 *   accent: accent fill, black text, the primary action outside a session, and the
 *     actions that log a set inside one (Set done, Stop and log).
 * secondary: the 64 outlined pill, every full-width action that isn't the primary one.
 *   default: grey outline.
 *   danger: the destructive answer, outlined in the danger colour.
 * pill: the compact 44 pill inside a row or header.
 *   accent: filled in the accent colour (Start).
 *   white: filled white (Create New).
 *   outline-white: outlined white (Finish).
 *   outline-black: outlined black, for use on a filled block.
 *   outline-danger: outlined in the danger colour (Delete).
 */
interface Tones {
  primary: 'light' | 'dark' | 'accent';
  secondary: 'default' | 'danger';
  pill: 'accent' | 'white' | 'outline-white' | 'outline-black' | 'outline-danger';
}

export type ButtonKind = keyof Tones;

const DEFAULT_TONE: { [K in ButtonKind]: Tones[K] } = {
  primary: 'light',
  secondary: 'default',
  pill: 'white',
};

type KindProps = { [K in ButtonKind]: { kind: K; tone?: Tones[K] } }[ButtonKind];

type ButtonProps = KindProps & Omit<ComponentProps<'button'>, 'className' | 'style'>;

export function Button({ kind, tone, type = 'button', children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      type={type}
      className={`button button--${kind} button--${kind}-${tone ?? DEFAULT_TONE[kind]}`}
    >
      {children}
    </button>
  );
}

export default Button;
