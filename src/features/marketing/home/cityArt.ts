/** The cities Listee shows by name: their landmark, a line drawing of it (48 × 44) and well-known areas. */
export interface CityArt {
  name: string
  landmark: string
  areas: string[]
  /** SVG path of the landmark, drawn as strokes. */
  path: string
  abroad?: boolean
}

export const CITY_ART: CityArt[] = [
  { name: 'Delhi', landmark: 'India Gate', areas: ['Connaught Place','Karol Bagh','Saket','Dwarka'], path: 'M10 40V14h28v26M8 14h32M12 10h24v4M16 7h16v3M18 40V27a6 6 0 0112 0v13M10 22h8M30 22h8M8 40h12M28 40h12' },
  { name: 'Mumbai', landmark: 'Gateway of India', areas: ['Bandra West','Andheri','Dadar','Powai'], path: 'M6 40V18h36v22M6 23h36M18 40V31a6 6 0 0112 0v9M10 40v-8a2 2 0 014 0v8M34 40v-8a2 2 0 014 0v8M9 18v-6M39 18v-6M17 18v-8M31 18v-8M20 18a4 4 0 018 0M4 40h40' },
  { name: 'Bengaluru', landmark: 'Vidhana Soudha', areas: ['Koramangala','Indiranagar','Whitefield','Jayanagar'], path: 'M5 40V24h38v16zM5 28h38M11 28v12M17 28v12M31 28v12M37 28v12M21 40v-8h6v8M17 24v-4h14v4M18 20a6 6 0 0112 0M24 14V8' },
  { name: 'Hyderabad', landmark: 'Charminar', areas: ['Gachibowli','Kukatpally','Secunderabad','Madhapur'], path: 'M9 40V12M13 40V12M35 40V12M39 40V12M9 12l2-6 2 6zM35 12l2-6 2 6zM13 20h22M13 24h22M18 40v-7a6 6 0 0112 0v7M9 16h4M35 16h4M6 40h36' },
  { name: 'Chennai', landmark: 'Temple gopuram', areas: ['T Nagar','Velachery','Adyar','Porur'], path: 'M10 40h28l-3-9H13zM14 31h20l-3-8H17zM18 23h12l-3-8h-6zM21 15v-4M24 15v-6M27 15v-4M21 40v-6h6v6M19 27h10M21 19h6' },
  { name: 'Kolkata', landmark: 'Howrah Bridge', areas: ['Salt Lake','Park Street','Dum Dum','Howrah'], path: 'M3 34h42M12 40V12M36 40V12M12 12c6 11 18 11 24 0M12 12L3 34M36 12l9 22M18 18v16M24 20v14M30 18v16' },
  { name: 'Jaipur', landmark: 'Hawa Mahal', areas: ['MI Road','Malviya Nagar','Vaishali Nagar','Raja Park'], path: 'M7 40V26h34v14zM12 26v-7h24v7M17 19v-6h14v6M20 13a4 4 0 018 0M12 40v-6a2 2 0 014 0v6M22 40v-6a2 2 0 014 0v6M32 40v-6a2 2 0 014 0v6M18 26v-3M24 26v-3M30 26v-3' },
  { name: 'Lucknow', landmark: 'Rumi Darwaza', areas: ['Hazratganj','Aminabad','Gomti Nagar','Aliganj'], path: 'M8 40V23a16 16 0 0132 0v17M16 40V27a8 8 0 0116 0v13M24 7V3M12 13l-3-3M36 13l3-3M8 40h8M32 40h8M12 40V24a12 12 0 0124 0v16' },
  { name: 'Indore', landmark: 'Rajwada', areas: ['Silicon City','Sarafa','Vijay Nagar','Palasia'], path: 'M9 40V18h30v22zM9 25h30M9 32h30M13 18v-6h22v6M20 40v-8h8v8M16 12V8M32 12V8M24 12V6M15 25v7M33 25v7M21 18v7M27 18v7' },
  { name: 'Jhansi', landmark: 'Jhansi Fort', areas: ['Sipri Bazar','Manik Chowk','Sadar Bazar','Bundelkhand University'], path: 'M5 40V20h4v4h4v-4h4v4h14v-4h4v4h4v-4h4v20zM20 40v-7a4 4 0 018 0v7M24 24V8l8 3-8 3M10 31h3M35 31h3' },
  { name: 'Dubai', landmark: 'Burj Khalifa', areas: ['Deira','Karama','Al Barsha','Jumeirah'], path: 'M24 3v9M21 40V20l3-8 3 8v20M17 40V26l4-3M31 40V26l-4-3M13 40v-8l4-2M35 40v-8l-4-2M7 40h34', abroad: true },
  { name: 'Singapore', landmark: 'Marina Bay', areas: ['Little India','Tampines','Jurong','Bugis'], path: 'M10 40l2-24h4l1 24M21 40V16h6v24M31 40l1-24h4l2 24M4 14c8-4 32-4 40 0l-3 2H7z', abroad: true },
  { name: 'London', landmark: 'Big Ben', areas: ['Southall','Wembley','Camden','Soho'], path: 'M18 40V14h12v26M16 14h16M18 14l6-10 6 10M15 40h18M24 18a4 4 0 100 8 4 4 0 000-8M24 20v2h2M22 30v10M26 30v10', abroad: true },
  { name: 'New York', landmark: 'Empire State', areas: ['Jackson Heights','Midtown','Brooklyn','Queens'], path: 'M24 3v9M21 16v-4h6v4M18 22v-6h12v6M14 40V22h20v18M20 26v10M24 26v10M28 26v10M8 40h32', abroad: true },
]

/** A street of shops, for a city that has no drawing yet. */
const STREET = 'M5 40V22h12v18M17 40V14h14v26M31 40V24h12v16M4 40h40M5 26h12M31 28h12M17 19h14M9 40v-7h4v7M21 40v-9h6v9M35 40v-7h4v7'

export function cityArt(name: string): CityArt {
  const key = name.trim().toLowerCase()
  return CITY_ART.find((c) => c.name.toLowerCase() === key) ?? { name, landmark: `Shops in ${name}`, areas: [], path: STREET }
}
