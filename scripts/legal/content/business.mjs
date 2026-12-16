// Who runs Voltrix: the card at the top of the Terms and the Privacy Policy, and every contact line, read this.
// From the CIPC registration details Ryan gave on 12 October 2026. CIPC changed the company's name from its
// number name to Voltrix the same evening; the registration number stays the same. `address` is null by Ryan's
// decision of 16 December 2026: the registered office is his home and must never be shown. It stays null until
// the company has an address for service that is not his home (an attorney's or accountant's, filed at CIPC);
// never put the registered office address back here or anywhere in the repository.
//
// The business email (hello@getvoltrix.app, the Zoho mailbox) and the website (getvoltrix.app, on Cloudflare
// Pages) were filled in on 16 December 2026, once each one worked; filling them in was not a material change
// (scripts/legal/README.md). The phone stays null until there is a business number, and the apps leave it out
// until then: fill it in here once it works (international format, '+27 ...'), run the build and commit.
// `email` must stay a Voltrix address, never a personal or free-mail one. The keys and their order are fixed:
// the apps and the Android workflow read them.
export const BUSINESS = {
  name: 'Voltrix (Pty) Ltd',
  registration: '2026/807973/07',
  address: null,
  email: 'hello@getvoltrix.app',
  phone: null,
  website: 'getvoltrix.app',
  informationOfficer: 'Ryan van Antwerp',
};
