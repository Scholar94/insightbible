import React, { useMemo, useState } from 'react';
import { MapPin, Navigation } from 'lucide-react';
import { formatRef, parseRefString } from '../../data/canonicalBooks';
import { MAP_PLACES, MAP_ROUTES } from '../../data/referenceLibrary';

interface BiblicalMapsViewProps {
  onNavigateRef: (bookId: string, chapter: number, verse?: number) => void;
}

export const BiblicalMapsView: React.FC<BiblicalMapsViewProps> = ({ onNavigateRef }) => {
  const [selectedRouteId, setSelectedRouteId] = useState<string>('ALL');
  const [selectedPlaceId, setSelectedPlaceId] = useState<string>('jerusalem');

  const activeRoute = MAP_ROUTES.find((r) => r.id === selectedRouteId) || null;
  const visiblePlaces = useMemo(() => {
    if (selectedRouteId === 'ALL') return MAP_PLACES;
    return MAP_PLACES.filter((p) => p.routeTags.includes(selectedRouteId));
  }, [selectedRouteId]);

  const activePlace = MAP_PLACES.find((p) => p.id === selectedPlaceId) || MAP_PLACES[0];

  const routePolylinePoints = useMemo(() => {
    if (!activeRoute) return '';
    return activeRoute.placeIds
      .map((pid) => MAP_PLACES.find((p) => p.id === pid))
      .filter(Boolean)
      .map((p) => `${p!.x},${p!.y}`)
      .join(' ');
  }, [activeRoute]);

  return (
    <div className="flex flex-col h-full">
      <div
        className="border-b px-6 py-4 space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <Navigation className="w-5 h-5" style={{ color: 'var(--accent-gold)' }} />
            Biblical Geography &amp; Historical Atlas
          </h1>
          <p className="text-xs mt-0.5" style={{ color: 'var(--text-muted)' }}>
            Explore ancient lands, Jerusalem, Galilee, Exodus, Twelve Tribes, Jesus’ ministry, Paul’s journeys, and the Seven Churches of Revelation
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => setSelectedRouteId('ALL')}
            className="rounded-lg px-3 py-1.5 font-medium cursor-pointer"
            style={{
              backgroundColor: selectedRouteId === 'ALL' ? 'var(--accent-navy)' : 'var(--bg-subtle)',
              color: selectedRouteId === 'ALL' ? '#FFFFFF' : 'var(--text-primary)',
            }}
          >
            All Biblical Lands ({MAP_PLACES.length})
          </button>
          {MAP_ROUTES.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedRouteId(r.id);
                if (r.placeIds[0]) setSelectedPlaceId(r.placeIds[0]);
              }}
              className="rounded-lg px-3 py-1.5 font-medium cursor-pointer"
              style={{
                backgroundColor: selectedRouteId === r.id ? r.color : 'var(--bg-subtle)',
                color: selectedRouteId === r.id ? '#FFFFFF' : 'var(--text-primary)',
              }}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* Interactive Vector Cartographic Atlas */}
        <div className="lg:col-span-8 p-4 sm:p-6 overflow-auto flex items-center justify-center" style={{ backgroundColor: 'var(--bg-canvas)' }}>
          <div className="w-full max-w-4xl rounded-xl border overflow-hidden shadow-sm" style={{ borderColor: 'var(--border-hairline)', backgroundColor: '#EAE2CE' }}>
            <svg viewBox="0 0 960 640" className="w-full h-auto block" role="img" aria-label="Biblical Mediterranean and Ancient Near East Map">
              {/* Mediterranean & Seas */}
              <rect x="0" y="0" width="960" height="640" fill="#D4E3EC" />
              {/* Landmasses (Simplified Ancient Mediterranean, Anatolia, Levant, Egypt, Mesopotamia) */}
              <path
                d="M0,40 L120,160 L190,100 L270,130 L310,160 L300,260 L480,260 L540,290 L520,480 L430,570 L390,510 L370,640 L0,640 Z"
                fill="#EAE0C8"
                stroke="#B6A88A"
                strokeWidth="1.5"
              />
              {/* Anatolia, Levant & Mesopotamia */}
              <path
                d="M280,120 L550,110 L960,110 L960,640 L430,640 L410,550 L455,480 L465,360 L500,275 L315,265 L295,180 Z"
                fill="#F2EAD7"
                stroke="#B6A88A"
                strokeWidth="1.5"
              />
              {/* Nile, Jordan, Tigris, Euphrates Rivers */}
              <path d="M350,640 Q345,560 355,485" fill="none" stroke="#6FA3C7" strokeWidth="4" />
              <path d="M495,355 L496,445" fill="none" stroke="#6FA3C7" strokeWidth="3" />
              <circle cx="496" cy="378" r="5" fill="#6FA3C7" />
              <ellipse cx="496" cy="458" rx="5" ry="12" fill="#6FA3C7" />
              <path d="M620,130 Q720,250 830,450" fill="none" stroke="#6FA3C7" strokeWidth="3" />
              <path d="M700,120 Q780,240 865,450" fill="none" stroke="#6FA3C7" strokeWidth="3" />

              {/* Sea & Region Labels */}
              <text x="195" y="395" fill="#466D8A" fontSize="15" fontStyle="italic" fontFamily="serif">Mediterranean Sea (The Great Sea)</text>
              <text x="580" y="330" fill="#8C7B5D" fontSize="13" letterSpacing="3">SYRIAN DESERT</text>
              <text x="740" y="315" fill="#8C7B5D" fontSize="13" letterSpacing="2">MESOPOTAMIA</text>
              <text x="310" y="555" fill="#8C7B5D" fontSize="13" letterSpacing="2">EGYPT</text>

              {/* Selected Route Overlay */}
              {activeRoute && routePolylinePoints && (
                <polyline
                  points={routePolylinePoints}
                  fill="none"
                  stroke={activeRoute.color}
                  strokeWidth="3"
                  strokeDasharray="7 5"
                />
              )}

              {/* City / Site Markers */}
              {visiblePlaces.map((pl) => {
                const isSelected = pl.id === activePlace.id;
                return (
                  <g
                    key={pl.id}
                    className="cursor-pointer"
                    onClick={() => setSelectedPlaceId(pl.id)}
                  >
                    <circle
                      cx={pl.x}
                      cy={pl.y}
                      r={isSelected ? 9 : 6}
                      fill={isSelected ? '#C9A24D' : '#162B56'}
                      stroke="#FFFFFF"
                      strokeWidth={2}
                    />
                    <text
                      x={pl.x + 10}
                      y={pl.y + 4}
                      fontSize={isSelected ? '12.5' : '11'}
                      fontWeight={isSelected ? '700' : '600'}
                      fill="#141B2D"
                    >
                      {pl.name}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Location Details Panel */}
        <div className="lg:col-span-4 border-l overflow-y-auto p-6 space-y-5" style={{ borderColor: 'var(--border-hairline)', backgroundColor: 'var(--bg-surface)' }}>
          {activeRoute && (
            <div className="rounded-lg border p-3.5 text-xs" style={{ borderColor: activeRoute.color, backgroundColor: 'var(--bg-subtle)' }}>
              <div className="font-semibold" style={{ color: activeRoute.color }}>{activeRoute.label}</div>
              <p className="mt-1" style={{ color: 'var(--text-secondary)' }}>{activeRoute.description}</p>
            </div>
          )}

          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--accent-gold)' }}>
              <MapPin className="w-3.5 h-3.5" />
              <span>{activePlace.region}</span>
            </div>
            <h2 className="text-2xl font-semibold">{activePlace.name}</h2>
            <p className="text-sm leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
              {activePlace.significance}
            </p>
          </div>

          <div className="border-t pt-4 space-y-2" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-xs font-semibold" style={{ color: 'var(--text-muted)' }}>Connected Scriptures</div>
            <div className="flex flex-wrap gap-2">
              {activePlace.refs.map((r) => {
                const p = parseRefString(r);
                if (!p) return null;
                return (
                  <button
                    key={r}
                    type="button"
                    onClick={() => onNavigateRef(p.bookId, p.chapter, p.verse)}
                    className="rounded border px-2.5 py-1 text-xs underline cursor-pointer"
                    style={{ borderColor: 'var(--border-hairline)', color: 'var(--accent-royal)' }}
                  >
                    {formatRef(p.bookId, p.chapter, p.verse)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="border-t pt-4 space-y-1.5" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-xs font-semibold mb-2" style={{ color: 'var(--text-muted)' }}>All Sites on Current View</div>
            <div className="grid grid-cols-2 gap-1.5">
              {visiblePlaces.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlaceId(p.id)}
                  className="text-left rounded border px-2.5 py-1.5 text-xs truncate cursor-pointer"
                  style={{
                    borderColor: p.id === activePlace.id ? 'var(--accent-gold)' : 'var(--border-hairline)',
                    backgroundColor: p.id === activePlace.id ? 'var(--bg-subtle)' : 'transparent',
                  }}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
