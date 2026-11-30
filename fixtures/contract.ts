import type { EntityCost as BackendAnswer } from '../plugins/costfluent-backend/src/types';
import type { EntityCost as CardAnswer } from '../plugins/costfluent/src/api/types';

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

// Each package states the answer's shape, since a frontend package may not import a backend one;
// the type check fails here the moment the two differ.
export const theCardReadsWhatTheBackendAnswers: Same<
  BackendAnswer,
  CardAnswer
> = true;
