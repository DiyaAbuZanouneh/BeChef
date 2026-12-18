import { FormInput } from '../ui'

/** Extra edit fields only a chef has. */
export default function ChefEditFields({ form, setForm, fieldError }) {
  return (
    <>
      <FormInput label="Specialty" required maxLength={150} value={form.specialty} onChange={(e) => setForm({ ...form, specialty: e.target.value })} hint="For example: Italian bread and pasta" error={fieldError('specialty')} />
      <FormInput as="textarea" label="About you" maxLength={2000} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} hint={`${form.bio.length} / 2000`} error={fieldError('bio')} />
    </>
  )
}
