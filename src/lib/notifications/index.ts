import { ConsoleNotifier } from './console-notifier';
import type { Notifier } from './types';

export function getNotifier(): Notifier {
  return new ConsoleNotifier();
}
