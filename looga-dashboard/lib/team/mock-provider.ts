import type {TeamProvider} from './provider'
import {fixture} from './fixtures'
import {transition} from './reducer'
export const mockProvider:TeamProvider={initial:fixture,dispatch:transition}
