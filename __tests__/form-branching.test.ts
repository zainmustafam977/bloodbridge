import {
  validateLastDonationDate,
  validateSignUpChoices,
} from '../src/domain/lifecycle';

const now = new Date('2027-01-01T12:00:00Z');

describe('BB-039 role branching and explicit choices', () => {
  it('role must be chosen explicitly', () => {
    const errors = validateSignUpChoices(
      {
        role: null,
        bloodGroup: null,
        availability: null,
        lastDonationMode: null,
        lastDonationDate: '',
      },
      now,
    );
    expect(errors.role).toBeTruthy();
  });

  it('donor/both must explicitly choose blood group, availability and last-donation status', () => {
    for (const role of ['donor', 'both'] as const) {
      const errors = validateSignUpChoices(
        {
          role,
          bloodGroup: null,
          availability: null,
          lastDonationMode: null,
          lastDonationDate: '',
        },
        now,
      );
      expect(errors.bloodGroup).toBeTruthy();
      expect(errors.availability).toBeTruthy();
      expect(errors.lastDonation).toBeTruthy();
    }
  });

  it('requester skips donor-only fields entirely', () => {
    const errors = validateSignUpChoices(
      {
        role: 'requester',
        bloodGroup: null,
        availability: null,
        lastDonationMode: null,
        lastDonationDate: '',
      },
      now,
    );
    expect(errors).toEqual({});
  });

  it('complete donor choices pass, including never donated', () => {
    expect(
      validateSignUpChoices(
        {
          role: 'donor',
          bloodGroup: 'O-',
          availability: 'today',
          lastDonationMode: 'never',
          lastDonationDate: '',
        },
        now,
      ),
    ).toEqual({});
    expect(
      validateSignUpChoices(
        {
          role: 'both',
          bloodGroup: 'B+',
          availability: 'now',
          lastDonationMode: 'date',
          lastDonationDate: '2026-06-01',
        },
        now,
      ),
    ).toEqual({});
  });

  it('last donation date must be a real past date', () => {
    expect(validateLastDonationDate('2027-02-31', now)).toBeTruthy();
    expect(validateLastDonationDate('2027-01-02', now)).toBeTruthy();
    expect(validateLastDonationDate('not-a-date', now)).toBeTruthy();
    expect(validateLastDonationDate('2026-12-01', now)).toBeUndefined();
    expect(
      validateSignUpChoices(
        {
          role: 'donor',
          bloodGroup: 'A+',
          availability: 'now',
          lastDonationMode: 'date',
          lastDonationDate: '',
        },
        now,
      ).lastDonation,
    ).toBeTruthy();
  });
});
