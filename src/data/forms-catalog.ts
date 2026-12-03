export type FormType = 'operating' | 'emergency'

export interface FormItem {
  id: string
  label: string
  indent?: 0 | 1 | 2
  isGroup?: boolean
  noCheckbox?: boolean
}

export interface SpecificIncidentColumn {
  label: string
  rows: string[]
}

export interface ExtraField {
  key: string
  label: string
  type: 'text' | 'number' | 'time' | 'date' | 'textarea' | 'coordinates'
  placeholder?: string
  unit?: string
  autoFillGps?: boolean
}

export interface ExtraFieldGroup {
  title: string
  position?: 'top' | 'bottom'
  fields: ExtraField[]
}

export interface ISMForm {
  formId: string
  formName: string
  formType: FormType
  category: string
  alarmBanner?: boolean
  headerNote?: string
  // Prominent amber safety warning shown above the checklist.
  warningNote?: string
  items: FormItem[]
  // Extra structured input fields beyond checkboxes
  extraFields?: ExtraFieldGroup[]
  specificIncidents?: {
    columns: SpecificIncidentColumn[]
  }
  // Special sections for emergency-broadcast
  sections?: {
    sectionLabel: string
    sectionDescription?: string
    items: FormItem[]
  }[]
}

const WARN =
  'Lithium batteries are volatile. A damaged, overheated or overcharged cell can go into thermal runaway: it vents toxic, flammable gas, can explode, and the fire re-ignites even after it appears to be out. In case of fire, raise the alarm and get the device off the boat as best as possible — only if it can be done safely.'

export const FORMS_CATALOG: ISMForm[] = [
  // ─── OPERATING PROCEDURES ────────────────────────────────────────────────

  {
    formId: 'watchkeeping-in-port',
    formName: 'Watchkeeping in Port',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'wip-1', label: 'Captains instructions', indent: 0 },
      { id: 'wip-2', label: 'Mooring', indent: 0 },
      { id: 'wip-3', label: 'Passerelle/Gangway', indent: 0 },
      { id: 'wip-4', label: 'Fenders and lines', indent: 0 },
      { id: 'wip-5', label: 'Security level', indent: 0 },
      { id: 'wip-6', label: 'Weather forecast', indent: 0 },
      { id: 'wip-7', label: 'Persons on board and locations', indent: 0 },
      { id: 'wip-8', label: 'Communications equipment status', indent: 0 },
      { id: 'wip-9', label: 'Lighting status', indent: 0 },
      { id: 'wip-10', label: 'Shore power and water', indent: 0 },
      { id: 'wip-11', label: 'Other equipment status', indent: 0 },
      { id: 'wip-12', label: 'Expected visitors or movements', indent: 0 },
      { id: 'wip-13', label: 'Port/Marina protocols', indent: 0 },
    ],
  },

  {
    formId: 'watchkeeping-at-sea',
    formName: 'Watchkeeping at Sea',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'was-1', label: 'Navigational Status confirmed', indent: 0 },
      { id: 'was-2', label: 'Operational Status confirmed', indent: 0 },
      { id: 'was-3', label: 'Standing orders read and understood', indent: 0 },
      { id: 'was-4', label: 'Night orders read and understood', indent: 0 },
      { id: 'was-5', label: 'Security level known', indent: 0 },
      { id: 'was-6', label: 'Radar settings and autopilot', indent: 0 },
      { id: 'was-7', label: 'Traffic', indent: 0 },
      { id: 'was-8', label: 'Communications equipment status', indent: 0 },
      { id: 'was-9', label: 'Navigation light status', indent: 0 },
      { id: 'was-10', label: 'Engine status', indent: 0 },
      { id: 'was-11', label: 'Other equipment status', indent: 0 },
      { id: 'was-12', label: 'Stability/Tanks', indent: 0 },
      { id: 'was-13', label: 'Night vision – fitness to take watch', indent: 0 },
    ],
  },

  {
    formId: 'towing',
    formName: 'Towing',
    formType: 'operating',
    category: 'Operating Procedures',
    headerNote: 'Generally consider the following:',
    items: [
      { id: 'tow-1', label: 'Check Status of Vessel Seaworthiness and Damage Control', indent: 0 },
      { id: 'tow-2', label: 'Inform Insurance Company', indent: 0 },
      { id: 'tow-3', label: 'Inform Shore Support Company & Owner if Applicable', indent: 0 },
      { id: 'tow-4', label: 'Illuminate the Fore Deck', indent: 0 },
      { id: 'tow-5', label: 'Ready Towing Bridle and Quick Disconnect Coupling', indent: 0 },
      { id: 'tow-6', label: "Ready Monkey's Fist & Coil Line Neatly", indent: 0 },
      { id: 'tow-7', label: 'Establish Radio Communications with Bridge & Tow Boat & Fore Deck', indent: 0 },
      { id: 'tow-8', label: 'Ready Life Jackets and other Life Saving Gear', indent: 0 },
      { id: 'tow-9', label: 'Ready Rigging Tools including an Axe and Flashlights', indent: 0 },
      { id: 'tow-10', label: 'Steering to Neutral and Locked Position', indent: 0 },
      { id: 'tow-11', label: 'Establish Status of Hydraulic & Electrical Power', indent: 0 },
      { id: 'tow-12', label: 'Establish Safe Towing Speed with Regards to Sea State & Deck Equipment', indent: 0 },
    ],
  },

  {
    formId: 'jet-ski-pre-voyage',
    formName: 'Jet Ski Pre Voyage Checklist',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'jsp-0', label: 'Consider the Following:-', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'jsp-1', label: 'Check Oil Level', indent: 0 },
      { id: 'jsp-2', label: 'Check Coolant Level', indent: 0 },
      { id: 'jsp-3', label: 'Check Engine', indent: 0 },
      { id: 'jsp-4', label: 'Check Bung is in place', indent: 0 },
      { id: 'jsp-5', label: 'Check Lifting Sling and Harness is in good condition', indent: 0 },
      { id: 'jsp-6', label: 'Check Safety Gear including Fire Extinguisher & Noise Making Device & Flares', indent: 0 },
      { id: 'jsp-7', label: 'Check Operator is not under the influence of Drugs or Alcohol', indent: 0 },
      { id: 'jsp-8', label: 'Check the Kill Switch and Lanyard', indent: 0 },
      { id: 'jsp-9', label: 'Check Life Vests for Condition and Fit', indent: 0 },
      { id: 'jsp-10', label: 'Ensure User is aware of Local Laws and Ordinances regarding Personal Water Craft', indent: 0 },
      { id: 'jsp-11', label: 'Check Weather Forecast and Sea Conditions', indent: 0 },
      { id: 'jsp-12', label: 'Agree Communications Procedures (VHF, UHF in waterproof bag)', indent: 0 },
      { id: 'jsp-13', label: 'Supervision (If required for Persons under legal operators age or beginners)', indent: 0 },
      { id: 'jsp-14', label: 'Ensure User is aware of any speed limits.', indent: 0 },
      { id: 'jsp-15', label: 'Check Maintenance Records', indent: 0 },
      { id: 'jsp-16', label: 'Ensure User is aware of the safe distance away from the Mother Vessel', indent: 0 },
      { id: 'jsp-17', label: 'Ensure User is aware of who has Right of Way and other Rules of the Road', indent: 0 },
      { id: 'jsp-18', label: 'Check Fuel Levels', indent: 0 },
    ],
  },

  {
    formId: 'security-patrols',
    formName: 'Security Patrols',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'sp-1', label: 'Refer to Captains standing orders and security plan', indent: 0 },
      { id: 'sp-2', label: 'Potential security threats understood', indent: 0 },
      { id: 'sp-3', label: 'Route agreed and familiarised', indent: 0 },
      { id: 'sp-4', label: 'Patrol timings and frequency agreed', indent: 0 },
      { id: 'sp-5', label: 'Keys obtained', indent: 0 },
      { id: 'sp-6', label: 'Communications agreed', indent: 0 },
      { id: 'sp-7', label: 'EMERGENCY PROCEDURES AGREED', indent: 0 },
    ],
  },

  {
    formId: 'leaving-port',
    formName: 'Leaving Port',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'lp-1', label: 'ETD advised to crew, dock master and agent', indent: 0 },
      { id: 'lp-2', label: 'Crew preparation and briefing', indent: 0 },
      { id: 'lp-3', label: 'Weather forecast and tide conditions', indent: 0 },
      { id: 'lp-4', label: 'Wind speed and direction', indent: 0 },
      { id: 'lp-5', label: 'Test and Ready', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lp-5a', label: 'Steering', indent: 1 },
      { id: 'lp-5b', label: 'Engines', indent: 1 },
      { id: 'lp-5c', label: 'Bow Thrusters', indent: 1 },
      { id: 'lp-5d', label: 'Winches', indent: 1 },
      { id: 'lp-5e', label: 'Wing Stations', indent: 1 },
      { id: 'lp-6', label: 'Communications with Shore', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lp-6a', label: 'Agent', indent: 1 },
      { id: 'lp-6b', label: 'Permission', indent: 1 },
      { id: 'lp-6c', label: 'Customs and Clearance', indent: 1 },
      { id: 'lp-6d', label: 'Security', indent: 1 },
      { id: 'lp-6e', label: 'Crew and Passenger list', indent: 1 },
      { id: 'lp-6f', label: 'Practique', indent: 1 },
      { id: 'lp-7', label: 'Range and fuel on board', indent: 0 },
      { id: 'lp-8', label: 'Passage plan', indent: 0 },
      { id: 'lp-9', label: 'Stow and secure items', indent: 0 },
      { id: 'lp-10', label: 'Passerelle or gangway stowed', indent: 0 },
      { id: 'lp-11', label: 'Fenders and mooring lines stowed', indent: 0 },
      { id: 'lp-12', label: 'Notice of Departure to Authorities', indent: 0 },
    ],
  },

  {
    formId: 'entering-port',
    formName: 'Entering Port',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'ep-1', label: 'ETA advised to crew, dockmaster and agent', indent: 0 },
      { id: 'ep-2', label: 'Crew preparation and briefing', indent: 0 },
      { id: 'ep-3', label: 'Weather forecast and tide conditions', indent: 0 },
      { id: 'ep-4', label: 'Wind speed and direction', indent: 0 },
      { id: 'ep-5', label: 'Test and Ready', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'ep-5a', label: 'Steering', indent: 1 },
      { id: 'ep-5b', label: 'Engines', indent: 1 },
      { id: 'ep-5c', label: 'Bow Thrusters', indent: 1 },
      { id: 'ep-5d', label: 'Winches', indent: 1 },
      { id: 'ep-5e', label: 'Wing Stations', indent: 1 },
      { id: 'ep-6', label: 'Communications with Shore', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'ep-6a', label: 'Agent', indent: 1 },
      { id: 'ep-6b', label: 'Permission', indent: 1 },
      { id: 'ep-6c', label: 'Customs and Clearance', indent: 1 },
      { id: 'ep-6d', label: 'Security', indent: 1 },
      { id: 'ep-6e', label: 'Crew and Passenger list', indent: 1 },
      { id: 'ep-6f', label: 'Practique', indent: 1 },
      { id: 'ep-7', label: 'Clear anchors', indent: 0 },
      { id: 'ep-8', label: 'Mooring plan', indent: 0 },
      { id: 'ep-9', label: 'Power and Water requirements', indent: 0 },
      { id: 'ep-10', label: 'Passerelle or gangway prepared', indent: 0 },
      { id: 'ep-11', label: 'Fenders and mooring lines deployed', indent: 0 },
      { id: 'ep-12', label: 'Notice of Arrival to Authorities', indent: 0 },
    ],
  },

  {
    formId: 'diving',
    formName: 'Diving',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'div-1', label: 'Weather – current/forecast/tide/swell', indent: 0 },
      { id: 'div-2', label: 'Agree dive plan', indent: 0 },
      { id: 'div-3', label: 'Equipment checked', indent: 0 },
      { id: 'div-4', label: 'Equipment familiarisation for new users', indent: 0 },
      { id: 'div-5', label: 'Tender deployed and manned', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'div-5a', label: 'Ensure sufficient fuel and supplies in tender', indent: 1 },
      { id: 'div-5b', label: 'Ensure distress flares and rescue equipment in tender', indent: 1 },
      { id: 'div-5c', label: 'Agree communications protocol with tender', indent: 1 },
      { id: 'div-6', label: 'Communications procedures agreed', indent: 0 },
      { id: 'div-7', label: 'EMERGENCY COMMUNICATIONS AGREED', indent: 0 },
      { id: 'div-8', label: 'Supervision of divers', indent: 0 },
      { id: 'div-9', label: 'Local laws and restrictions understood', indent: 0 },
      { id: 'div-10', label: 'Display required flags/lights', indent: 0 },
      { id: 'div-11', label: 'Briefing on conduct and behaviour', indent: 0 },
      { id: 'div-12', label: 'Operational briefing', indent: 0 },
      { id: 'div-13', label: 'Emergency procedure briefing', indent: 0 },
      { id: 'div-14', label: 'Disclaimers agreed and signed', indent: 0 },
    ],
  },

  {
    formId: 'bunkering',
    formName: 'Bunkering',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'bun-1', label: 'Assign Responsibilities', indent: 0 },
      { id: 'bun-2', label: 'Bunker Plan', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'bun-2a', label: 'Quantity required', indent: 1 },
      { id: 'bun-2b', label: 'Rate of transfer', indent: 1 },
      { id: 'bun-2c', label: 'Tanks to be filled', indent: 1 },
      { id: 'bun-2d', label: 'Supervision', indent: 1 },
      { id: 'bun-2e', label: 'Communications', indent: 1 },
      { id: 'bun-3', label: 'Check condition of hoses and fittings', indent: 0 },
      { id: 'bun-4', label: 'Display required flags/lights', indent: 0 },
      { id: 'bun-5', label: 'AGREE EMERGENCY PROCEDURES WITH SHORE', indent: 0 },
      { id: 'bun-6', label: 'Ready or deploy pollution counter measures', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'bun-6a', label: 'Mats', indent: 1 },
      { id: 'bun-6b', label: 'Granules', indent: 1 },
      { id: 'bun-6c', label: 'Boom', indent: 1 },
      { id: 'bun-7', label: 'Ensure no naked lights – post warning signs', indent: 0 },
      { id: 'bun-8', label: 'Fuel samples taken', indent: 0 },
      { id: 'bun-9', label: 'Oil record book completed', indent: 0 },
      { id: 'bun-10', label: 'Receipts checked and filed', indent: 0 },
    ],
    extraFields: [
      {
        title: 'Bunkering Times',
        position: 'top',
        fields: [
          { key: 'start_time', label: 'Start Time', type: 'time' },
          { key: 'end_time', label: 'End Time', type: 'time' },
        ],
      },
      {
        title: 'Fuel Levels — Before Bunkering',
        position: 'top',
        fields: [
          { key: 'daily_fuel_before', label: 'Daily Tank Before', type: 'number', unit: 'L', placeholder: 'L' },
          { key: 'aft_fuel_before', label: 'Aft Tank Before', type: 'number', unit: 'L', placeholder: 'L' },
          { key: 'fwd_fuel_before', label: 'Fwd Tank Before', type: 'number', unit: 'L', placeholder: 'L' },
        ],
      },
      {
        title: 'Fuel Levels — After Bunkering',
        position: 'bottom',
        fields: [
          { key: 'daily_fuel_after', label: 'Daily Tank After', type: 'number', unit: 'L', placeholder: 'L' },
          { key: 'aft_fuel_after', label: 'Aft Tank After', type: 'number', unit: 'L', placeholder: 'L' },
          { key: 'fwd_fuel_after', label: 'Fwd Tank After', type: 'number', unit: 'L', placeholder: 'L' },
          { key: 'total_fuel_taken', label: 'Total Fuel Taken', type: 'number', unit: 'L', placeholder: 'L' },
        ],
      },
    ],
  },

  {
    formId: 'anchoring',
    formName: 'Anchoring',
    formType: 'operating',
    category: 'Operating Procedures',
    items: [
      { id: 'anc-1', label: 'Consider the following', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'anc-1a', label: 'How many shackles are required', indent: 1 },
      { id: 'anc-1b', label: 'What holding ground', indent: 1 },
      { id: 'anc-1c', label: 'Current/Depth/Tide', indent: 1 },
      { id: 'anc-1d', label: 'Other vessels in proximity', indent: 1 },
      { id: 'anc-2', label: 'Swinging circle', indent: 0 },
      { id: 'anc-3', label: 'Weather Forecast', indent: 0 },
      { id: 'anc-4', label: "Location – Check chart or pilot book warnings", indent: 0 },
      { id: 'anc-5', label: "Display 'At Anchor' signals", indent: 0 },
      { id: 'anc-6', label: 'Plan crew/passenger movements on and off yacht', indent: 0 },
      { id: 'anc-7', label: 'Agree communications procedures', indent: 0 },
      { id: 'anc-8', label: 'Toys', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'anc-8a', label: 'Intended use', indent: 1 },
      { id: 'anc-8b', label: 'Supervision', indent: 1 },
      { id: 'anc-8c', label: 'Communications', indent: 1 },
      { id: 'anc-9', label: 'Tender', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'anc-9a', label: 'Intended use', indent: 1 },
      { id: 'anc-9b', label: 'Designated person to remain with tender if ashore', indent: 1 },
      { id: 'anc-9c', label: 'Communications', indent: 1 },
      { id: 'anc-10', label: 'Shore Communications', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'anc-10a', label: 'Shore permission/clearance', indent: 1 },
      { id: 'anc-10b', label: 'Customs', indent: 1 },
      { id: 'anc-10c', label: 'Security', indent: 1 },
      { id: 'anc-10d', label: 'Practique', indent: 1 },
      { id: 'anc-10e', label: 'Crew/Passenger list', indent: 1 },
      { id: 'anc-11', label: 'Security Watch', indent: 0 },
    ],
    extraFields: [
      {
        title: 'Anchor Position',
        position: 'top',
        fields: [
          { key: 'coordinates', label: 'Coordinates (GPS)', type: 'coordinates', autoFillGps: true },
          { key: 'depth', label: 'Depth', type: 'text', unit: 'm', placeholder: 'm' },
          { key: 'shackles_out', label: 'Shackles Out', type: 'text', placeholder: '#' },
          { key: 'holding_ground', label: 'Holding Ground', type: 'text', placeholder: 'e.g. sand, mud' },
        ],
      },
    ],
  },

  // ─── LITHIUM BATTERY PROCEDURES ──────────────────────────────────────────

  {
    formId: 'lithium-battery-charging',
    formName: 'Lithium Battery Charging',
    formType: 'operating',
    category: 'Operating Procedures',
    headerNote: 'Applies to e-foils, e-bikes, scooters, drones, power tools, laptops, power banks, radios and any other lithium-ion / LiPo device.',
    warningNote: WARN,
    items: [
      { id: 'lic-1', label: 'Before charging', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lic-1a', label: 'Inspect battery and device – no swelling, cracks, dents, leaks, burn marks or water damage', indent: 1 },
      { id: 'lic-1b', label: 'Do NOT charge a battery that is damaged, swollen, wet, very hot or very cold – quarantine it and inform the Captain', indent: 1 },
      { id: 'lic-1c', label: "Use only the manufacturer's charger and cable, in good condition – no damaged leads or improvised adaptors", indent: 1 },
      { id: 'lic-1d', label: 'Let a battery that has just been used cool to ambient temperature before charging', indent: 1 },
      { id: 'lic-2', label: 'Charging location', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lic-2a', label: 'Charge only in the designated charging area, on a non-combustible surface / in a LiPo safety bag or box', indent: 1 },
      { id: 'lic-2b', label: 'Clear of fuel, flammables, bedding, cushions and soft furnishings – never charge in cabins or on bunks', indent: 1 },
      { id: 'lic-2c', label: 'Well ventilated, out of direct sun and away from heat sources', indent: 1 },
      { id: 'lic-2d', label: 'Close to an exit / open deck so the device can be removed quickly', indent: 1 },
      { id: 'lic-2e', label: 'Fire extinguisher, fire blanket and heat-resistant gloves within reach; smoke/heat detector covers the area', indent: 1 },
      { id: 'lic-3', label: 'While charging – KEEP WATCH', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lic-3a', label: 'Never leave a charging battery unattended – a named crew member keeps watch for the whole charge', indent: 1 },
      { id: 'lic-3b', label: 'No charging overnight or while the crew is asleep or ashore', indent: 1 },
      { id: 'lic-3c', label: 'Monitor temperature regularly (touch / IR thermometer) – warm is normal, hot is not', indent: 1 },
      { id: 'lic-3d', label: 'Watch for swelling, hissing, popping, smoke, sweet/chemical smell or rapid heating', indent: 1 },
      { id: 'lic-3e', label: 'If any warning sign: unplug at the wall if safe, raise the alarm, and move the device to open deck / off the boat', indent: 1 },
      { id: 'lic-4', label: 'After charging', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lic-4a', label: 'Unplug as soon as fully charged – do not leave on charge', indent: 1 },
      { id: 'lic-4b', label: 'Let the battery cool before use or storage', indent: 1 },
      { id: 'lic-4c', label: 'Record the charge in this log', indent: 1 },
      { id: 'lic-5', label: 'In case of fire', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lic-5a', label: 'Raise the alarm – follow the Fire emergency procedure', indent: 1 },
      { id: 'lic-5b', label: 'Unplug at the wall if it is safe to do so', indent: 1 },
      { id: 'lic-5c', label: 'Get the device off the boat as best as possible – into the sea or onto the dock with gloves / fire blanket / bucket, only if safe', indent: 1 },
      { id: 'lic-5d', label: 'If it cannot be moved: cool with large amounts of water and keep cooling; close doors and stop ventilation to the space', indent: 1 },
      { id: 'lic-5e', label: 'Expect re-ignition – keep it isolated and under watch for at least 24 h', indent: 1 },
    ],
    extraFields: [
      {
        title: 'Charging Record',
        position: 'top',
        fields: [
          { key: 'device', label: 'Device / Battery', type: 'text', placeholder: 'e.g. e-foil battery #2' },
          { key: 'location', label: 'Charging Location', type: 'text', placeholder: 'e.g. Aft deck charging box' },
          { key: 'watch_keeper', label: 'Crew Keeping Watch', type: 'text' },
          { key: 'start_time', label: 'Start Time', type: 'time' },
        ],
      },
      {
        title: 'Temperature & Completion',
        position: 'bottom',
        fields: [
          { key: 'max_temp', label: 'Max Temperature Observed', type: 'number', unit: '°C', placeholder: '°C' },
          { key: 'end_time', label: 'End Time (unplugged)', type: 'time' },
          { key: 'remarks', label: 'Remarks / Abnormalities', type: 'textarea' },
        ],
      },
    ],
  },

  {
    formId: 'lithium-battery-storage',
    formName: 'Lithium Battery Storage',
    formType: 'operating',
    category: 'Operating Procedures',
    headerNote: 'Applies to spare batteries and stowed lithium-powered devices and toys.',
    warningNote: WARN,
    items: [
      { id: 'lis-1', label: 'Stowage location', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lis-1a', label: 'Store in the designated, ventilated, cool and dry location – out of direct sun, away from engines and heat sources', indent: 1 },
      { id: 'lis-1b', label: 'Away from fuel, paints, solvents, gas bottles and other flammables', indent: 1 },
      { id: 'lis-1c', label: 'Close to open deck so devices can be removed quickly – not in cabins, lockers below the waterline or the engine room', indent: 1 },
      { id: 'lis-1d', label: 'Fire extinguisher and fire blanket nearby; area covered by a smoke/heat detector', indent: 1 },
      { id: 'lis-2', label: 'Battery condition', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lis-2a', label: 'Store at partial charge (approx. 30–60 %) for long periods – not fully charged or fully flat', indent: 1 },
      { id: 'lis-2b', label: 'Inspect before stowing – damaged, swollen or wet batteries are NOT stored with the others', indent: 1 },
      { id: 'lis-2c', label: 'Quarantine damaged batteries in a LiPo bag / metal box on open deck and arrange proper disposal ashore', indent: 1 },
      { id: 'lis-3', label: 'Securing', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lis-3a', label: 'Secure for sea – batteries must not slide, fall or be crushed', indent: 1 },
      { id: 'lis-3b', label: 'Protect terminals from short circuit (caps, tape or original packaging); keep loose batteries apart and away from metal objects', indent: 1 },
      { id: 'lis-3c', label: 'Use LiPo safety bags / fire-resistant boxes for spares', indent: 1 },
      { id: 'lis-3d', label: 'Keep salt water and moisture out', indent: 1 },
      { id: 'lis-4', label: 'Monitoring', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lis-4a', label: 'Check stored batteries regularly – swelling, heat, smell, corrosion', indent: 1 },
      { id: 'lis-4b', label: 'A stored battery that feels warm is a warning sign – treat as a potential fire', indent: 1 },
      { id: 'lis-4c', label: 'Keep an inventory of lithium batteries on board and where they are stowed', indent: 1 },
      { id: 'lis-5', label: 'In case of fire', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'lis-5a', label: 'Raise the alarm – follow the Fire emergency procedure', indent: 1 },
      { id: 'lis-5b', label: 'Get the device(s) off the boat as best as possible – into the sea or onto the dock, only if safe', indent: 1 },
      { id: 'lis-5c', label: 'Move nearby batteries away from the heat to stop it spreading', indent: 1 },
      { id: 'lis-5d', label: 'If it cannot be moved: cool with large amounts of water, close off the space, expect re-ignition', indent: 1 },
    ],
    extraFields: [
      {
        title: 'Storage Check',
        position: 'top',
        fields: [
          { key: 'location', label: 'Stowage Location', type: 'text' },
          { key: 'items', label: 'Batteries / Devices Checked', type: 'textarea', placeholder: 'e.g. 4 × e-foil, 2 × drone, 6 × radio' },
          { key: 'remarks', label: 'Remarks / Defects Found', type: 'textarea' },
        ],
      },
    ],
  },

  {
    formId: 'lithium-battery-use',
    formName: 'Lithium Battery Use',
    formType: 'operating',
    category: 'Operating Procedures',
    headerNote: 'Before and during use of e-foils, e-bikes, scooters, drones, power tools and other lithium-powered equipment.',
    warningNote: WARN,
    items: [
      { id: 'liu-1', label: 'Before use', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'liu-1a', label: 'Inspect battery, casing, seals and connectors – no swelling, cracks, corrosion or water ingress', indent: 1 },
      { id: 'liu-1b', label: 'Battery correctly seated and latched; connectors clean and dry', indent: 1 },
      { id: 'liu-1c', label: 'Do not use a battery that has been dropped, crushed, submerged beyond its rating or that smells / feels abnormal', indent: 1 },
      { id: 'liu-1d', label: "User briefed on the device and the manufacturer's limits", indent: 1 },
      { id: 'liu-2', label: 'During use', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'liu-2a', label: 'Use within manufacturer limits – avoid overheating, overloading and running the battery completely flat', indent: 1 },
      { id: 'liu-2b', label: 'Monitor battery temperature – stop and let it cool if it becomes hot', indent: 1 },
      { id: 'liu-2c', label: 'Keep out of direct sun and off hot decks between uses', indent: 1 },
      { id: 'liu-2d', label: 'Stop immediately at any warning sign: heat, swelling, hissing, smoke or smell', indent: 1 },
      { id: 'liu-3', label: 'After use', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'liu-3a', label: 'Rinse salt water off as per manufacturer (battery sealed); dry connectors', indent: 1 },
      { id: 'liu-3b', label: 'Inspect for damage from impacts or drops', indent: 1 },
      { id: 'liu-3c', label: 'Allow to cool before charging – then follow the Lithium Battery Charging procedure', indent: 1 },
      { id: 'liu-3d', label: 'Report any damage or abnormal behaviour to the Captain / Engineer and quarantine the battery', indent: 1 },
      { id: 'liu-4', label: 'In case of fire', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'liu-4a', label: 'Raise the alarm – follow the Fire emergency procedure', indent: 1 },
      { id: 'liu-4b', label: 'Get the device off the boat as best as possible – into the sea or onto the dock, only if safe', indent: 1 },
      { id: 'liu-4c', label: 'Keep people clear of the smoke – it is toxic', indent: 1 },
      { id: 'liu-4d', label: 'If it cannot be moved: cool with large amounts of water and expect re-ignition', indent: 1 },
    ],
    extraFields: [
      {
        title: 'Use Record',
        position: 'top',
        fields: [
          { key: 'device', label: 'Device / Battery', type: 'text' },
          { key: 'user', label: 'User', type: 'text' },
          { key: 'remarks', label: 'Remarks / Defects Found', type: 'textarea' },
        ],
      },
    ],
  },

  // ─── EMERGENCY PROCEDURES ────────────────────────────────────────────────

  {
    formId: 'violent-act',
    formName: 'Violent Act',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: false,
    headerNote: 'Generally consider the following:',
    items: [
      { id: 'va-1', label: 'Attempt to diffuse incident if safely possible', indent: 0 },
      { id: 'va-2', label: 'Remove passengers away from incident if possible', indent: 0 },
      { id: 'va-3', label: 'Remove non essential crew from incident if possible', indent: 0 },
      { id: 'va-4', label: 'Retreat to secure area if possible', indent: 0 },
      { id: 'va-5', label: 'Preserve evidence', indent: 0 },
    ],
  },

  {
    formId: 'steering-failure',
    formName: 'Steering Failure',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: false,
    items: [
      { id: 'sf-1', label: 'Prepare for anchoring in shallow water', indent: 0 },
      { id: 'sf-2', label: 'Exhibit Not Under Command lights / shapes', indent: 0 },
      { id: 'sf-3', label: 'Commence sound signaling', indent: 0 },
      { id: 'sf-4', label: 'Broadcast urgency message to ships in the vicinity (steering failure)', indent: 0 },
      { id: 'sf-5', label: 'Engage emergency steering', indent: 0 },
      { id: 'sf-6', label: 'Keep away from ships and traffic', indent: 0 },
      { id: 'sf-7', label: 'Prepare engines for maneuvering / manual valves on gear boxes', indent: 0 },
      { id: 'sf-8', label: 'Determine proximity of traffic and navigational dangers', indent: 0 },
      { id: 'sf-9', label: 'Request assistance from nearby vessels if possible', indent: 0 },
      { id: 'sf-10', label: 'Identify nearest anchorages or safe havens', indent: 0 },
      { id: 'sf-11', label: 'Make anchor ready', indent: 0 },
    ],
  },

  {
    formId: 'security-breach',
    formName: 'Security Breach',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: false,
    items: [
      { id: 'sb-1', label: 'Refer to Ship Security Plan', indent: 0 },
      { id: 'sb-2', label: 'Activate covert Ships Security Alert alarm', indent: 0 },
      { id: 'sb-3', label: 'Contact shore - other vessels - security response organisation', indent: 0 },
      { id: 'sb-4', label: 'Remove passengers away from incident if possible', indent: 0 },
      { id: 'sb-5', label: 'Retreat to secure area if possible', indent: 0 },
      { id: 'sb-6', label: 'Preserve evidence', indent: 0 },
    ],
  },

  {
    formId: 'pollution',
    formName: 'Pollution',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'pol-1', label: 'Stop source of spill and close all valves', indent: 0 },
      { id: 'pol-2', label: 'Sound emergency alarm and activate response plan', indent: 0 },
      { id: 'pol-3', label: 'Reduce level of oil by transfer to empty/slack tanks', indent: 0 },
      { id: 'pol-4', label: 'Pump water into tank to create water cushion to prevent further oil spill', indent: 0 },
      { id: 'pol-5', label: 'Commence clean up procedures, deploy containment boom', indent: 0 },
      { id: 'pol-6', label: 'Assess fire risks', indent: 0 },
      { id: 'pol-7', label: 'Assess weather and tide effects on spill', indent: 0 },
      { id: 'pol-8', label: 'Make initial report as per Appendix 5 SOPEP', indent: 0 },
      { id: 'pol-9', label: 'Complete clean up', indent: 0 },
      { id: 'pol-10', label: 'Follow up reports as necessary as per Section 2.3 SOPEP', indent: 0 },
      { id: 'pol-11', label: 'Contact Company/Owners/Insurers/Flag Administration', indent: 0 },
      { id: 'pol-12', label: 'Take photographs and document steps taken to reduce pollution', indent: 0 },
    ],
    specificIncidents: {
      columns: [
        {
          label: 'Collision',
          rows: [
            'Assess possibility of further damage, capsize, sinking',
            'Check stability',
            'Request assistance',
          ],
        },
        {
          label: 'Bunkering',
          rows: [
            'Stop operations',
            'Check scuppers/freeing ports',
            'Open other tank',
          ],
        },
        {
          label: 'Discharge of Slops',
          rows: [
            'Stop operations',
            'Check scuppers/freeing ports',
          ],
        },
        {
          label: 'Garbage',
          rows: [
            'Collect by tender',
          ],
        },
      ],
    },
  },

  {
    formId: 'medical-emergency',
    formName: 'Medical Emergency',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: false,
    items: [
      { id: 'med-1', label: 'Administer First Aid', indent: 0 },
      { id: 'med-2', label: 'Seek radio medical advice', indent: 0 },
      { id: 'med-3', label: 'Identify nearest landing point accessible by ambulance', indent: 0 },
      { id: 'med-4', label: 'Determine what assistance required', indent: 0 },
      { id: 'med-5', label: 'Contact emergency services', indent: 0 },
      { id: 'med-vs', label: 'Human vital signs (reference)', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'med-vs-1', label: 'Breathing (adult): 12–16 breaths per minute', indent: 1, noCheckbox: true },
      { id: 'med-vs-2', label: 'Breathing (babies / young kids): 20–30 breaths per minute', indent: 1, noCheckbox: true },
      { id: 'med-vs-3', label: 'Pulse: 60–80 beats per minute (faster in babies or children)', indent: 1, noCheckbox: true },
      { id: 'med-vs-4', label: 'Body temperature: 36.9 °C', indent: 1, noCheckbox: true },
      { id: 'med-vs-5', label: 'Blood pressure: 120 / 80', indent: 1, noCheckbox: true },
    ],
  },

  {
    formId: 'man-overboard',
    formName: 'Man Overboard',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'mob-1', label: 'Release lifebuoy with light + hand smoke signal on the side the person has fallen', indent: 0 },
      { id: 'mob-2', label: 'Sound 3 prolonged blasts on the ship’s whistle (repeat as necessary); ring general alarm', indent: 0 },
      { id: 'mob-3', label: 'Activate MOB function on GPS — note ship position, wind speed, direction and time', indent: 0 },
      { id: 'mob-4', label: 'Post lookout with binoculars — maintain continuous visual watch on the MOB', indent: 0 },
      { id: 'mob-5', label: 'Place engines on stand-by', indent: 0 },
      { id: 'mob-6', label: 'Perform MOB yacht manoeuvres', indent: 0 },
      { id: 'mob-7', label: 'Crew ready with life jackets, fins and security line', indent: 0 },
      { id: 'mob-8', label: 'Prepare medical kit', indent: 0 },
      { id: 'mob-9', label: 'Man searchlights', indent: 0 },
      { id: 'mob-10', label: 'Launch rescue boat to recover casualty', indent: 0 },
      { id: 'mob-11', label: 'Distribute UHF / VHF for communication', indent: 0 },
      { id: 'mob-12', label: 'Broadcast a MAYDAY alert', indent: 0 },
      { id: 'mob-13', label: 'Administer first aid as required', indent: 0 },
      { id: 'mob-14', label: 'Identify suitable landing point to disembark casualty if required', indent: 0 },
      { id: 'mob-15', label: 'Contact contracted medical assistance', indent: 0 },
    ],
  },

  {
    formId: 'main-propulsion-failure',
    formName: 'Main Propulsion Failure',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'mpf-1', label: 'Prepare for anchoring in shallow water', indent: 0 },
      { id: 'mpf-2', label: 'Exhibit Not Under Command lights / shapes', indent: 0 },
      { id: 'mpf-3', label: 'Commence sound signaling', indent: 0 },
      { id: 'mpf-4', label: 'Keep away from ships and traffic', indent: 0 },
      { id: 'mpf-5', label: 'Prepare engines for maneuvering / manual valves on gear boxes', indent: 0 },
      { id: 'mpf-6', label: 'Can the yacht be manoeuvred', indent: 0 },
      { id: 'mpf-7', label: 'Identify nearest anchorages or safe haven', indent: 0 },
      { id: 'mpf-8', label: 'Request assistance from nearby vessels', indent: 0 },
      { id: 'mpf-9', label: 'Determine if repairs can be made in-situ', indent: 0 },
      { id: 'mpf-10', label: 'Prepare tow if required', indent: 0 },
    ],
  },

  {
    formId: 'grounding',
    formName: 'Grounding',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'gnd-1', label: 'Sound Emergency Alarm', indent: 0 },
      { id: 'gnd-2', label: 'Assess damage', indent: 0 },
      { id: 'gnd-3', label: 'Passengers Mustered', indent: 0 },
      { id: 'gnd-4', label: 'All persons not involved in tackling incident to don lifejackets', indent: 0 },
      { id: 'gnd-5', label: 'Start bilge pumps', indent: 0 },
      { id: 'gnd-6', label: 'Minimise Pollution – Deploy pollution control kit if required', indent: 0 },
      { id: 'gnd-7', label: 'Identify nearest safe haven or landing point', indent: 0 },
      { id: 'gnd-8', label: 'Request assistance from nearby vessels', indent: 0 },
      { id: 'gnd-9', label: 'Display lights and shapes', indent: 0 },
      { id: 'gnd-10', label: 'Ready liferafts for deployment', indent: 0 },
      { id: 'gnd-11', label: 'Initiate PAN PAN or MAYDAY', indent: 0 },
    ],
    specificIncidents: {
      columns: [
        {
          label: 'Remaining Aground',
          rows: [
            'Consider state of tide',
            'Consider ballast/fuel transfer',
            'Lay out ground tackle',
            'Request external assistance',
            'Consider transfer of passengers',
          ],
        },
        {
          label: 'Before refloating',
          rows: [
            'Assess damage and stability',
            'Repair any damaged areas or isolate damaged areas',
            'Test engines, intakes and filters',
            'Formulate plan to refloat vessel',
            'Agree procedures and communications',
          ],
        },
        {
          label: 'After refloating',
          rows: [
            'Reassess damage and stability',
            'Test engines, intakes and filters',
            'Assess seaworthiness',
            'Clear away tackle etc',
            'Contact insurers and notify authorities',
          ],
        },
      ],
    },
  },

  {
    formId: 'flooding',
    formName: 'Flooding',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'fld-1', label: 'Sea / swell state — position yacht head to wind?', indent: 0 },
      { id: 'fld-2', label: 'Close watertight doors, deadlights, hatches and all openings', indent: 0 },
      { id: 'fld-3', label: 'Sound emergency alarm', indent: 0 },
      { id: 'fld-4', label: 'Prepare lifejackets', indent: 0 },
      { id: 'fld-5', label: 'Switch on deck lighting at night', indent: 0 },
      { id: 'fld-6', label: 'Muster passengers, if carried, at emergency stations (Main or Fly Deck)', indent: 0 },
      { id: 'fld-7', label: 'Remove passengers away from the damaged area', indent: 0 },
      { id: 'fld-8', label: 'Check bilges and tanks statement', indent: 0 },
      { id: 'fld-9', label: 'Check for fire and damage', indent: 0 },
      { id: 'fld-10', label: 'Prepare emergency pump valve for fire or flooding position', indent: 0 },
      { id: 'fld-11', label: 'Start bilge pumps', indent: 0 },
      { id: 'fld-12', label: 'Ready emergency bilge pump', indent: 0 },
      { id: 'fld-13', label: 'Switch off electric sources on compartment involved', indent: 0 },
      { id: 'fld-14', label: 'Passengers mustered & counted', indent: 0 },
      { id: 'fld-15', label: 'All persons not involved in response to don lifejackets', indent: 0 },
      { id: 'fld-16', label: 'Assess damage paying particular attention to stability', indent: 0 },
      { id: 'fld-17', label: 'Broadcast distress alert and message if the ship is in grave and imminent danger', indent: 0 },
      { id: 'fld-18', label: 'Offer / give assistance to other ship if appropriate', indent: 0 },
      { id: 'fld-19', label: 'Drop the tender off if appropriate', indent: 0 },
      { id: 'fld-20', label: 'Identify nearest safe haven or landing point', indent: 0 },
      { id: 'fld-21', label: 'Request assistance from nearby vessels', indent: 0 },
      { id: 'fld-22', label: 'Ready liferafts for deployment', indent: 0 },
      { id: 'fld-23', label: 'Initiate PAN PAN or MAYDAY', indent: 0 },
    ],
    specificIncidents: {
      columns: [
        {
          label: 'Ingress in engine room',
          rows: [
            'Will pumps start ?',
            'Can pumps cope ?',
            'Extra pumping available?',
            'Is stability affected?',
          ],
        },
        {
          label: 'Ingress from hull outside engine room',
          rows: [
            'Locate ingress',
            'Isolate space',
            'Can pumps cope',
            'Extra pumping available?',
            'Is stability affected?',
          ],
        },
      ],
    },
  },

  {
    formId: 'fire',
    formName: 'Fire',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'fire-1', label: 'Sound general alarm', indent: 0 },
      { id: 'fire-2', label: 'Acknowledge alarm on panel and confirm real localization', indent: 0 },
      { id: 'fire-3', label: 'Establish communications through UHF', indent: 0 },
      { id: 'fire-4', label: 'Check for missing and injured persons', indent: 0 },
      { id: 'fire-5', label: 'If engine room is on fire, prepare for engine failure and abandon ship', indent: 0 },
      { id: 'fire-6', label: 'Prepare the emergency pump / ready emergency fire pump', indent: 0 },
      { id: 'fire-7', label: 'Guests on the opposite side, with life jackets and flashlights', indent: 0 },
      { id: 'fire-8', label: 'Position the ship on windward side if possible', indent: 0 },
      { id: 'fire-9', label: 'Close down ventilation fans and doors; isolate electric zone', indent: 0 },
      { id: 'fire-10', label: 'Close Dampers and Ready Emergency Fuel Cutoffs', indent: 0 },
      { id: 'fire-11', label: 'Remove passengers away from the source of fire', indent: 0 },
      { id: 'fire-12', label: 'Deploy fire fighting team', indent: 0 },
      { id: 'fire-13', label: 'Treat and record any injuries to passengers and crew', indent: 0 },
      { id: 'fire-14', label: 'Muster and count passengers and crew not involved in dealing with incident', indent: 0 },
      { id: 'fire-15', label: 'All persons not involved in fighting fire to don lifejackets', indent: 0 },
      { id: 'fire-16', label: 'Broadcast a security alert if the ship is in grave or imminent danger', indent: 0 },
      { id: 'fire-17', label: 'If assistance is required, broadcast a MAYDAY message', indent: 0 },
      { id: 'fire-18', label: 'Identify nearest safe haven or landing point', indent: 0 },
      { id: 'fire-19', label: 'Request assistance from nearby vessels', indent: 0 },
      { id: 'fire-20', label: 'Ready liferafts for deployment', indent: 0 },
      { id: 'fire-21', label: 'Initiate PAN PAN or MAYDAY', indent: 0 },
      { id: 'fire-det', label: 'Determinate:', indent: 0, isGroup: true, noCheckbox: true },
      { id: 'fire-det-1', label: 'The class of fire (A / B / C / E)', indent: 1 },
      { id: 'fire-det-2', label: 'Appropriate extinguishing agent', indent: 1 },
      { id: 'fire-det-3', label: 'Appropriate method of attack', indent: 1 },
    ],
    specificIncidents: {
      columns: [
        {
          label: 'Engine Room Fire',
          rows: [
            'Batten down Engine Room',
            'Shut down fans & vents',
            'Inject CO2 from remote release',
            'Close fuel shut off valves',
            'Boundary Cooling',
          ],
        },
        {
          label: 'Wheelhouse Fire',
          rows: [
            'Remove essentials (Handheld VHF, SART, etc)',
            'Shut down fans & vents',
            'Batten down',
            'Activate sprinkler system',
            'Boundary Cooling',
          ],
        },
        {
          label: 'Accommodation Space Fire',
          rows: [
            'Evacuate persons',
            'Shut down fans & vents',
            'Batten down',
            'Activate sprinkler system',
            'Boundary Cooling',
          ],
        },
      ],
    },
  },

  {
    formId: 'emergency-broadcast',
    formName: 'Emergency Broadcast',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: false,
    items: [],
    sections: [
      {
        sectionLabel: 'Pan Pan — urgency call',
        sectionDescription:
          'Use when there is an urgent safety concern that is NOT immediately life-threatening, e.g. injury that is serious but stable, mechanical or steering failure, person overboard recovered, slow controllable leak, vessel drifting. Pan Pan takes priority over all traffic except a Mayday. Upgrade to Mayday if the situation becomes grave and imminent.',
        items: [
          { id: 'eb-pp-1', label: 'Pan Pan, Pan Pan, Pan Pan' },
          { id: 'eb-pp-2', label: 'All stations, all stations, all stations' },
          { id: 'eb-pp-3', label: 'This is "Rise Above", "Rise Above", "Rise Above"' },
          { id: 'eb-pp-4', label: 'Call sign Victor 7 Bravo 3 2 5 8, Victor 7 Bravo 3 2 5 8, Victor 7 Bravo 3 2 5 8' },
          { id: 'eb-pp-5', label: 'In position Lat……..Long……… or by reference to known point' },
          { id: 'eb-pp-6', label: 'I require ……………………type of assistance' },
          { id: 'eb-pp-7', label: 'We have …… Persons on board and …….. (Any further information)' },
          { id: 'eb-pp-8', label: 'Over' },
        ],
      },
      {
        sectionLabel: 'MAYDAY — distress call',
        sectionDescription:
          'Use ONLY when the vessel or a person on board is in grave and imminent danger and immediate assistance is required, e.g. uncontrolled fire, sinking, life-threatening medical emergency, abandoning ship, collision with major flooding. Mayday takes absolute priority over all radio traffic.',
        items: [
          { id: 'eb-md-1', label: 'MAYDAY, MAYDAY, MAYDAY' },
          { id: 'eb-md-2', label: 'All stations, all stations, all stations' },
          { id: 'eb-md-3', label: 'This is "Rise Above", "Rise Above", "Rise Above"' },
          { id: 'eb-md-4', label: 'Call sign Victor 7 Bravo 3 2 5 8, Victor 7 Bravo 3 2 5 8, Victor 7 Bravo 3 2 5 8' },
          { id: 'eb-md-5', label: 'In position Lat……..Long……… or by reference to known point' },
          { id: 'eb-md-6', label: 'I require ……………………type of assistance' },
          { id: 'eb-md-7', label: 'We have …… Persons on board and …….. (Any further information)' },
          { id: 'eb-md-8', label: 'Over' },
        ],
      },
    ],
  },

  {
    formId: 'collision',
    formName: 'Collision',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    items: [
      { id: 'col-1', label: 'Close watertight doors, deadlights and openings', indent: 0 },
      { id: 'col-2', label: 'Sound emergency alarm', indent: 0 },
      { id: 'col-3', label: 'Prepare lifejackets', indent: 0 },
      { id: 'col-4', label: 'Switch on deck lighting at night', indent: 0 },
      { id: 'col-5', label: 'Muster passengers, if carried, at emergency stations (Main or Fly Deck)', indent: 0 },
      { id: 'col-6', label: 'Remove passengers away from the damaged area', indent: 0 },
      { id: 'col-7', label: 'Check bilges and tanks statement after collision', indent: 0 },
      { id: 'col-8', label: 'Check for fire and damage', indent: 0 },
      { id: 'col-9', label: 'Assess damage throughout whole vessel and sound tanks', indent: 0 },
      { id: 'col-10', label: 'Prepare emergency pump valve for fire or flooding position', indent: 0 },
      { id: 'col-11', label: 'Start bilge pumps if hull is breached or water is being taken on board', indent: 0 },
      { id: 'col-12', label: 'Switch off electric sources on compartment involved', indent: 0 },
      { id: 'col-13', label: 'Muster and count passengers and crew not involved in dealing with incident', indent: 0 },
      { id: 'col-14', label: 'Offer assistance to other ship', indent: 0 },
      { id: 'col-15', label: 'Broadcast distress alert and message if the ship is in grave and imminent danger', indent: 0 },
      { id: 'col-16', label: 'Give assistance if required, otherwise broadcast an emergency message to ships in vicinity', indent: 0 },
      { id: 'col-17', label: 'Drop the tender off if appropriate', indent: 0 },
      { id: 'col-18', label: 'Identify nearest landing point', indent: 0 },
      { id: 'col-19', label: 'Request assistance from nearby vessels', indent: 0 },
      { id: 'col-20', label: 'Display navigation lights / shapes & illuminate muster & embarkation areas', indent: 0 },
      { id: 'col-21', label: 'Prepare liferafts to be deployed if required', indent: 0 },
      { id: 'col-22', label: 'Prepare SART + EPIRB', indent: 0 },
    ],
    specificIncidents: {
      columns: [
        {
          label: 'Collision with another vessel',
          rows: [
            'Consider own vessel stability/condition and withdrawal from other vessel',
            'Minimise pollution',
            'Offer assistance to other vessel if capable',
            'Exchange vessels details',
            'Inform insurance company as soon as possible',
          ],
        },
        {
          label: 'Collision with fixed structure',
          rows: [
            'Consider own vessel stability/condition/withdrawal from structure',
            'Minimise pollution',
            'Inform insurance company as soon as possible',
          ],
        },
        {
          label: 'Collision with submerged object',
          rows: [
            'Consider own vessel stability/condition. Identify object if possible',
            'Minimise pollution',
            'Broadcast navigation warning',
            'Inform insurance company as soon as possible',
          ],
        },
      ],
    },
  },
  {
    formId: 'abandoning-ship',
    formName: 'Abandoning Ship',
    formType: 'emergency',
    category: 'Emergency Procedures',
    alarmBanner: true,
    headerNote: 'Only order abandonment when the vessel is in grave and imminent danger and it is safer to leave than to remain on board.',
    items: [
      { id: 'abs-1', label: 'Broadcast distress alert and message to the authorities', indent: 0 },
      { id: 'abs-2', label: 'Instruct crew and guests to put on lifejackets and wear adequate warm clothing', indent: 0 },
      { id: 'abs-3', label: 'Prepare to launch life rafts — ensure sea painters are attached to the ship', indent: 0 },
      { id: 'abs-4', label: 'Close bunker valves', indent: 0 },
      { id: 'abs-5', label: 'Turn off generators', indent: 0 },
      { id: 'abs-6', label: 'Prepare SART + EPIRB', indent: 0 },
      { id: 'abs-7', label: 'Take ship’s papers, medical kit, portable VHF, GPS, flares and extra warm clothing / water if time permits', indent: 0 },
      { id: 'abs-8', label: 'Embark all guests and crew into the life rafts or tender if appropriate', indent: 0 },
      { id: 'abs-9', label: 'Ensure life rafts / tender remain in safe proximity to the ship and in contact with each other', indent: 0 },
      { id: 'abs-10', label: 'Muster — verify head count against crew and guest list', indent: 0 },
      { id: 'abs-11', label: 'Maintain a continuous listening watch on VHF Ch 16', indent: 0 },
    ],
  },
]

export const OPERATING_FORMS = FORMS_CATALOG.filter(f => f.formType === 'operating')
export const EMERGENCY_FORMS = FORMS_CATALOG.filter(f => f.formType === 'emergency')

export function getFormById(formId: string): ISMForm | undefined {
  return FORMS_CATALOG.find(f => f.formId === formId)
}