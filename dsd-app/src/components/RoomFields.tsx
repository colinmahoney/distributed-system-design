import { Dimension } from './Dimension'
import type { ScreenProps } from './screenProps'
import { Segmented } from './Segmented'

type FieldProps = Omit<ScreenProps, 'results'>

export function RoomFields({ config, update, updateRequirements }: FieldProps) {
  const setRoom = (key: 'lengthMeters' | 'widthMeters') => (meters: number) =>
    updateRequirements({ room: { ...config.room, [key]: meters } })
  return (
    <>
      <div className="field">
        <span className="field-label">Units</span>
        <Segmented label="Units" value={config.units} onChange={(units) => update({ units })}
          options={[{ value: 'imperial', label: 'Imperial' }, { value: 'metric', label: 'Metric' }]} />
      </div>
      <Dimension units={config.units} label="Room length" value={config.room.lengthMeters} onChange={setRoom('lengthMeters')} />
      <Dimension units={config.units} label="Room width" value={config.room.widthMeters} onChange={setRoom('widthMeters')} />
    </>
  )
}

/** Ear height, which sets how far the sound travels. */
export function ListenerField({ config, updateRequirements }: Omit<FieldProps, 'update'>) {
  return (
    <Dimension units={config.units} label="Ear height" value={config.room.listenerHeightMeters}
      onChange={(listenerHeightMeters) => updateRequirements({ room: { ...config.room, listenerHeightMeters } })} />
  )
}

/** Asks for the ceiling height, or for the speakers' own height when they hang below it. */
export function HeightField({ config, updateRequirements, mode = 'guided' }: Omit<FieldProps, 'update'> & { mode?: 'guided' | 'expert' }) {
  const heightKey = config.category === 'ceiling' ? 'ceilingHeightMeters' : 'pendantHeightMeters'
  const label = config.category === 'ceiling'
    ? 'Ceiling height'
    : mode === 'expert' ? 'Suspension height' : 'Speaker height'
  return (
    <Dimension key={heightKey} units={config.units} label={label}
      value={config.room[heightKey]} onChange={(meters) => updateRequirements({ room: { ...config.room, [heightKey]: meters } })} />
  )
}
