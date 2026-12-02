import test from 'node:test';
import assert from 'node:assert/strict';

import { canViewDependentClaim } from '../src/claim-visibility.js';
import { listDependentClaims, findDependentClaim } from '../src/claim-status.js';

const routine = {
  id: 'SYN-ROUTINE',
  status: 'Processed',
  billed: 100,
  planPaid: 80,
  sensitive: false
};

const sensitive = {
  id: 'SYN-SENSITIVE',
  status: 'Denied',
  billed: 900,
  planPaid: 0,
  sensitive: true
};

function authenticatedInput(dependent, claims = []) {
  return { authenticated: true, subscriber: true, dependent, claims };
}

test('001-US3-AS1: shows routine and hides sensitive claims for a 16-year-old', () => {
  assert.equal(canViewDependentClaim({
    age: 16,
    confidential: false,
    sensitive: false
  }), true);
  assert.equal(canViewDependentClaim({
    age: 16,
    confidential: false,
    sensitive: true
  }), false);
});

test('001-US3-AS2: fails closed when privacy facts or age are unknown', () => {
  assert.equal(canViewDependentClaim({
    age: 9,
    confidential: undefined,
    sensitive: false
  }), false);
  assert.equal(canViewDependentClaim({
    age: 9,
    confidential: false,
    sensitive: undefined
  }), false);
  assert.equal(canViewDependentClaim({
    age: undefined,
    confidential: false,
    sensitive: false
  }), false);
  assert.equal(canViewDependentClaim({
    age: -1,
    confidential: false,
    sensitive: false
  }), false);
  assert.equal(canViewDependentClaim({
    age: 9.5,
    confidential: false,
    sensitive: false
  }), false);
});

test('001-US3-AS3: hides every claim for a confidential 9-year-old', () => {
  const withClaims = authenticatedInput({
    age: 9,
    confidential: true
  }, [routine, sensitive]);
  const withNoClaims = authenticatedInput({
    age: 9,
    confidential: false
  }, []);

  assert.deepEqual(
    listDependentClaims(withClaims),
    listDependentClaims(withNoClaims)
  );
});

test('001-US3-AS4: leaves no trace of a sensitive adolescent claim in a list response', () => {
  const withSensitiveClaim = authenticatedInput({
    age: 16,
    confidential: false
  }, [routine, sensitive]);
  const routineOnly = authenticatedInput({
    age: 16,
    confidential: false
  }, [routine]);

  assert.deepEqual(
    listDependentClaims(withSensitiveClaim),
    listDependentClaims(routineOnly)
  );
});

test('001-US3-AS5: hides adult claims while preserving the adult privacy message', () => {
  const withClaims = authenticatedInput({
    age: 19,
    confidential: false
  }, [routine, sensitive]);
  const withNoClaims = authenticatedInput({
    age: 19,
    confidential: false
  }, []);

  const responseWithClaims = listDependentClaims(withClaims);
  const responseWithNoClaims = listDependentClaims(withNoClaims);

  assert.deepEqual(responseWithClaims, responseWithNoClaims);
  assert.equal(responseWithClaims.message, "Adult dependents' claims are private.");
});

test('001-US3-AS6: makes a hidden sensitive claim match a missing claim lookup', () => {
  const input = authenticatedInput({
    age: 16,
    confidential: false
  }, [routine, sensitive]);

  assert.deepEqual(
    findDependentClaim(input, sensitive.id),
    findDependentClaim(input, 'SYN-MISSING')
  );
  assert.equal(findDependentClaim(input, sensitive.id).status, 404);

  assert.throws(
    () => listDependentClaims({ ...input, authenticated: false }),
    /Unauthorized/
  );
  assert.throws(
    () => findDependentClaim({ ...input, subscriber: false }, sensitive.id),
    /Forbidden/
  );
});
