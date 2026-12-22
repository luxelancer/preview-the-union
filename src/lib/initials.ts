import { invitation as i } from "@/config/demo";

// The couple's initials from their English names, for the wax seal. An accent
// would be lost at that size, so É is set as E.
export function sealInitials() {
  const [first, second] = [i.bride, i.groom].map((person) =>
    person.name.en.trim().normalize("NFD").charAt(0).toUpperCase(),
  );
  // Without a letter from A to Z the seal stays plain.
  return /^[A-Z]{2}$/.test(first + second) ? first + second : null;
}
