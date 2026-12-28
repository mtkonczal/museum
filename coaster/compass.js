// Compass bearing in degrees to museum yaw. The museum's −z points east.
export const bearing = (degrees) => ((90 - degrees) * Math.PI) / 180;
