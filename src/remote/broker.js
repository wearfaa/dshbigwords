/**
 * Self-hosted builds point the remote-control feature at their own MQTT broker
 * by setting this constant (or the MQTT_URL environment variable, which
 * scripts/build.mjs bakes into the copy of this file it puts in the output
 * tree). Empty keeps the public instance's broker.
 */
export const BROKER_OVERRIDE = '';
