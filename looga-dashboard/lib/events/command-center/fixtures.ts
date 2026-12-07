import type { ScenarioId } from '../types'
import { SCENARIOS } from '../fixtures'
import { demoProvider } from '../demo-provider'
import { commandSnapshot } from './selectors'
import type { CommandScenario, CommandSnapshot } from './contracts'

export const commandScenarios = SCENARIOS
/** Fresh fixture, with explicit missing/unavailable states. */
export function loadCommandScenario(id: ScenarioId, eventId?: string): CommandSnapshot {
  return commandSnapshot(demoProvider.load(id),eventId)
}
export function listCommandScenarios(): CommandScenario[] {
  return commandScenarios.map(s=>({...s,snapshot:loadCommandScenario(s.id)}))
}
