export function toggleChecklistItem(checked, index) {
  return checked.includes(index)
    ? checked.filter((item) => item !== index)
    : [...checked, index];
}
