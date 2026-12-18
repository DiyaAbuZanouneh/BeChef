import { Award, BookOpen, ChefHat, CircleCheck, CircleX, Mail, Star } from 'lucide-react'
import './NotificationIcon.css'

// Icon and tone per notification key, so a list can be scanned at a glance.
const KINDS = {
  badge_earned: { icon: Award, tone: 'gold' },
  chef_application_approved: { icon: CircleCheck, tone: 'green' },
  chef_application_rejected: { icon: CircleX, tone: 'red' },
  new_chef_application: { icon: ChefHat, tone: 'brand' },
  new_contact_message: { icon: Mail, tone: 'blue' },
  new_course_review: { icon: Star, tone: 'gold' },
  course_published: { icon: BookOpen, tone: 'green' },
  course_unpublished: { icon: BookOpen, tone: 'slate' },
}

export default function NotificationIcon({ type }) {
  const { icon: Icon, tone } = KINDS[type] ?? { icon: BookOpen, tone: 'brand' }
  return (
    <span className={`notif-icon notif-icon--${tone}`} aria-hidden="true">
      <Icon size={18} />
    </span>
  )
}
