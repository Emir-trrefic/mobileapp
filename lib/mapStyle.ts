import type { MapStyleElement } from 'react-native-maps';

// Android (Google) haritasının rengi; iOS'ta Apple Haritalar telefonun temasını kendisi izler.
const hide = (featureType: string): MapStyleElement => ({ featureType, stylers: [{ visibility: 'off' }] });

export const darkMap: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#0E1832' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8A97B6' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0A1328' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'landscape.man_made', elementType: 'geometry', stylers: [{ color: '#111D3B' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#10283A' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1E2D54' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#2A3D70' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#071028' }] },
  hide('poi.business'),
  hide('transit'),
];

export const lightMap: MapStyleElement[] = [
  { elementType: 'geometry', stylers: [{ color: '#F1F3F8' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#5A667F' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#FFFFFF' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#DDEBDD' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#FFFFFF' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#E1E7F3' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#CBDCF2' }] },
  hide('poi.business'),
  hide('transit'),
];
