import TopNav from '@/components/layout/TopNav'
import TeamClient from './TeamClient'
import './team-live.css'

export default function TeamPage() {
  return (
    <>
      <TopNav title="Mon équipe" subtitle="Gère tes agents de contrôle" />
      <TeamClient />
    </>
  )
}
