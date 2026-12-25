/**
 * Traffic Data Adapter (Prototype)
 * Currently returns manually maintained demonstration traffic levels stored on each DropOffPoint.
 * Structured as a standalone service so a real traffic API can be plugged in later without changing controllers.
 */
const VALID_TRAFFIC_LEVELS = ['Low', 'Medium', 'High', 'Unknown'];

const getTrafficLevel = (dropOffDoc) => {
  const level = dropOffDoc?.trafficLevel;
  return VALID_TRAFFIC_LEVELS.includes(level) ? level : 'Unknown';
};

/**
 * Small tie-breaking/bonus score for traffic condition.
 * Traffic never overrides mandatory verification, safety, accessibility, availability, or distance.
 */
const getTrafficScoreBonus = (level) => {
  switch (level) {
    case 'Low':
      return 12;
    case 'Medium':
      return 6;
    case 'High':
      return 0;
    default:
      // Unknown traffic stays neutral so valid locations are never unfairly penalized
      return 5;
  }
};

module.exports = {
  VALID_TRAFFIC_LEVELS,
  getTrafficLevel,
  getTrafficScoreBonus,
};
