import { Dimension } from './Dimension'
import type { ScreenProps } from './screenProps'
import { Segmented } from './Segmented'

export function RoomFields({ config, update, updateRequirements }: Omit<ScreenProps, 'results'>) {
  const heightKey = config.category === 'ceiling' ? 'ceilingHeightMeters' : 'pendantHeightMeters'
  const setRoom = (key: keyof typeof config.room) => (meters: number) =>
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
      <Dimension key={heightKey} units={config.units} label={config.category === 'ceiling' ? 'Ceiling height' : 'Speaker height'}
        value={config.room[heightKey]} onChange={setRoom(heightKey)} />
    </>
  )
}
