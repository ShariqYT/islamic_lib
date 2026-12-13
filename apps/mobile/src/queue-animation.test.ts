import { describe, expect, it } from 'vitest';
import { createQueueKeys } from './queue-animation';

describe('queue animation identities', () => {
  it('follows entries through reorder and removal, including duplicate recordings', () => {
    const keys = createQueueKeys<{id: string}>();
    const a = { id: 'a' }, b = { id: 'b' }, duplicate = { id: 'a' };
    const original = keys([a, b, duplicate]);
    expect(new Set(original).size).toBe(3);
    expect(keys([duplicate, a, b])).toEqual([original[2], original[0], original[1]]);
    expect(keys([a, duplicate])).toEqual([original[0], original[2]]);
    expect(new Set(keys([a, a])).size).toBe(2);
  });
});
