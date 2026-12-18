import { BookOpen, GraduationCap, ListChecks, ListVideo, MessageSquare, Star, Users, UtensilsCrossed } from 'lucide-react'
import { ROLES } from '../../features/auth/roles'
import ChefEditFields from './ChefEditFields'
import ChefHeroActions from './ChefHeroActions'
import ChefSections from './ChefSections'
import StudentSections from './StudentSections'

/**
 * What each role sees on its profile. ProfilePage reads this, so the page itself has no "if role".
 * Common: eyebrow, roleLabel, readOnlyNote. Optional: compact (small neutral cover), subtitle, verified,
 * stats, HeroActions, Sections (body), EditFields and formDefaults (extra edit fields).
 */
export const ROLE_CONFIG = {
  [ROLES.CHEF]: {
    eyebrow: 'BeChef instructor',
    roleLabel: 'Chef account',
    readOnlyNote: 'Your email, certificate, role and approval status can only be changed by BeChef.',
    subtitle: (profile) => profile.specialty,
    verified: (profile) => profile.status === 'approved',
    stats: (profile) => [
      { icon: BookOpen, label: 'Courses', value: profile.stats.courses },
      { icon: Users, label: 'Students', value: profile.stats.students },
      { icon: ListVideo, label: 'Lessons', value: profile.stats.lessons },
      { icon: UtensilsCrossed, label: 'Recipes', value: profile.stats.recipes },
      { icon: Star, label: 'Rating', value: profile.average_rating === null ? '–' : profile.average_rating.toFixed(1) },
      { icon: MessageSquare, label: 'Reviews', value: profile.review_count },
    ],
    HeroActions: ChefHeroActions,
    Sections: ChefSections,
    EditFields: ChefEditFields,
    formDefaults: (profile) => ({ specialty: profile.specialty ?? '', bio: profile.bio ?? '' }),
  },

  [ROLES.STUDENT]: {
    compact: true,
    eyebrow: 'BeChef student',
    roleLabel: 'Student account',
    readOnlyNote: 'Your email and role can only be changed by BeChef.',
    stats: (profile) => [
      { icon: BookOpen, label: 'Enrolled courses', value: profile.stats.enrolled },
      { icon: ListChecks, label: 'Lessons completed', value: profile.stats.lessons_completed },
      { icon: GraduationCap, label: 'Courses completed', value: profile.stats.courses_completed },
    ],
    Sections: StudentSections,
  },

  [ROLES.ADMIN]: {
    compact: true,
    eyebrow: 'BeChef administrator',
    roleLabel: 'Administrator account',
    readOnlyNote: 'Your email and role can only be changed by BeChef.',
  },
}
