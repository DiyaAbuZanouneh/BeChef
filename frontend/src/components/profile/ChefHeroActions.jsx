import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Camera, ExternalLink } from 'lucide-react'
import { Button, notify } from '../ui'
import { chefProfileService } from '../../features/chefCourses/chefProfileService'

const ALLOWED = ['image/jpeg', 'image/png', 'image/webp']
const MAX_BYTES = 5 * 1024 * 1024 // same limits as POST /chef/profile/cover

/** Chef-only hero actions: change the cover photo, open the public profile. */
export default function ChefHeroActions({ profile, onChange }) {
  const input = useRef(null)
  const [uploading, setUploading] = useState(false)

  async function pick(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (!ALLOWED.includes(file.type)) { notify.error('Use a JPG, PNG or WebP image.'); return }
    if (file.size > MAX_BYTES) { notify.error('The cover photo must be 5 MB or smaller.'); return }

    setUploading(true)
    try {
      onChange({ cover_image_url: await chefProfileService.uploadCover(file) })
      notify.success('Cover photo updated.')
    } catch (error) {
      const data = error.response?.data
      notify.error(data?.errors?.cover_image?.[0] || data?.message || 'Could not update the cover photo. Try again.')
    } finally {
      setUploading(false)
    }
  }

  return (
    <>
      <input ref={input} type="file" accept={ALLOWED.join(',')} hidden onChange={pick} />
      <Button variant="secondary" loading={uploading} onClick={() => input.current.click()}><Camera size={16} aria-hidden="true" />Change cover photo</Button>
      <Link className="btn btn--secondary" to={`/chefs/${profile.public_id}`}><ExternalLink size={16} aria-hidden="true" />View public profile</Link>
    </>
  )
}
