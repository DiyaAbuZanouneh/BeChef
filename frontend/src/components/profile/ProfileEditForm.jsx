import { useState } from 'react'
import { Info, Pencil } from 'lucide-react'
import { Button, FormInput, ImageUpload } from '../ui'

/**
 * Name and photo for every role. A role adds its own fields through ExtraFields.
 * Props: profile, initialExtra (starting values of the extra fields), ExtraFields, readOnlyNote,
 * saving, errors (Laravel validation errors), message (non-field error), onSave(form), onCancel.
 */
export default function ProfileEditForm({ profile, initialExtra, ExtraFields, readOnlyNote, saving, errors, message, onSave, onCancel }) {
  const [form, setForm] = useState({ name: profile.name, avatar: null, ...initialExtra })
  const fieldError = (name) => errors[name]?.[0]

  function submit(event) {
    event.preventDefault()
    if (!saving) onSave(form)
  }

  return (
    <form className="profile-edit" onSubmit={submit} noValidate>
      <h2><Pencil size={20} aria-hidden="true" />Edit profile</h2>
      <ImageUpload label="Profile photo" value={profile.avatar_url} onChange={(file) => setForm({ ...form, avatar: file })} error={fieldError('avatar')} />
      <FormInput label="Name" required maxLength={150} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={fieldError('name')} />
      {ExtraFields && <ExtraFields form={form} setForm={setForm} fieldError={fieldError} />}
      <p className="profile-edit__readonly"><Info size={16} aria-hidden="true" />{readOnlyNote}</p>
      {message && <p role="alert" className="profile-edit__error">{message}</p>}
      <div className="row">
        <Button type="submit" loading={saving}>Save changes</Button>
        <Button variant="secondary" disabled={saving} onClick={onCancel}>Cancel</Button>
      </div>
    </form>
  )
}
