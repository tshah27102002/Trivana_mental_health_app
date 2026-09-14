import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  Easing,
  Dimensions,
  Image,
  Alert,
  Linking
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import Geolocation from '@react-native-community/geolocation';
import { request, PERMISSIONS, RESULTS, check } from 'react-native-permissions';
import { useTheme } from '../../contexts';
import { Input } from '../../components/common';
import { AuthStackParamList } from '../../types/navigation';
import { getResponsiveFontSize, getResponsivePadding, getResponsiveGap, isSmallDevice, isTablet } from '../../utils/responsive';
import { authAPI } from '../../services/api';
import AutoTrackingService from '../../services/autoTrackingService';

type AddressScreenNavigationProp = NativeStackNavigationProp<AuthStackParamList, 'AddressScreen'>;

interface RouteParams {
  birthDate?: string;
  gender?: string;
  institution?: string;
  institutionType?: string;
  courseLoad?: string;
  year?: string;
  major?: string;
  phoneNumber?: string;
  primaryConcerns?: string[];
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

const AddressScreen: React.FC = () => {
  const navigation = useNavigation<AddressScreenNavigationProp>();
  const route = useRoute();
  const signupData = (route.params as RouteParams) || {};
  const { theme } = useTheme();
  
  // Address fields
  const [streetAddress, setStreetAddress] = useState('');
  const [apartmentUnit, setApartmentUnit] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  
  // Errors
  const [streetError, setStreetError] = useState('');
  const [cityError, setCityError] = useState('');
  const [stateError, setStateError] = useState('');
  const [zipError, setZipError] = useState('');
  
  // Animation refs
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;
  const mascotScale = useRef(new Animated.Value(0.8)).current;
  const mascotOpacity = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  
  useEffect(() => {
    // Start entrance animations
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        easing: Easing.out(Easing.back(1.2)),
        useNativeDriver: true,
      }),
      Animated.sequence([
        Animated.delay(300),
        Animated.parallel([
          Animated.timing(mascotOpacity, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.spring(mascotScale, {
            toValue: 1,
            tension: 50,
            friction: 7,
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();
    
    // Start floating animation for mascot
    const floatingAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: -8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 8,
          duration: 2000,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ])
    );
    
    setTimeout(() => {
      floatingAnimation.start();
    }, 1000);
    
    return () => {
      floatingAnimation.stop();
    };
  }, []);

  const requestLocationPermission = async (): Promise<boolean> => {
    try {
      let permission;
      if (Platform.OS === 'android') {
        permission = PERMISSIONS.ANDROID.ACCESS_FINE_LOCATION;
      } else {
        permission = PERMISSIONS.IOS.LOCATION_WHEN_IN_USE;
      }

      const currentStatus = await check(permission);
      
      if (currentStatus === RESULTS.GRANTED) {
        return true;
      }

      // BLOCKED means the user permanently denied - must go to Settings
      if (currentStatus === RESULTS.BLOCKED) {
        Alert.alert(
          'Location Permission Required',
          'Location access is required to auto-fill your address. Please enable location permission in your device settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => {
              Linking.openSettings();
            }}
          ]
        );
        return false;
      }

      // UNAVAILABLE means the feature is not available on this device
      if (currentStatus === RESULTS.UNAVAILABLE) {
        Alert.alert(
          'Location Unavailable',
          'Location services are not available on this device. Please enter your address manually.'
        );
        return false;
      }

      // DENIED or LIMITED - request permission (shows the system modal)
      const result = await request(permission);

      if (result === RESULTS.GRANTED || result === RESULTS.LIMITED) {
        return true;
      } else if (result === RESULTS.BLOCKED) {
        // User permanently denied from the system modal
        Alert.alert(
          'Permission Denied',
          'Location permission was denied. You can enable it in Settings.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => {
              Linking.openSettings();
            }}
          ]
        );
        return false;
      } else {
        // DENIED - user dismissed or soft-denied
        Alert.alert(
          'Permission Required',
          'Location permission is needed to auto-fill your address. You can try again or enter your address manually.'
        );
        return false;
      }

      return false;
    } catch (error) {
      console.error('Permission request error:', error);
      return false;
    }
  };

  const getCurrentLocation = async () => {
    setGettingLocation(true);
    
    try {
      // Request location permission first
      const hasPermission = await requestLocationPermission();
      
      if (!hasPermission) {
        setGettingLocation(false);
        Alert.alert(
          'Permission Required',
          'Location permission is required to auto-fill your address. Please enter your address manually or grant permission to continue.'
        );
        return;
      }

      Geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude, accuracy } = position.coords;
          console.log('Location obtained:', {
            latitude,
            longitude,
            accuracy,
            platform: Platform.OS
          });

          // Alert the user about location accuracy on iOS for debugging
          if (Platform.OS === 'ios' && __DEV__) {
            console.log('iOS Location Debug:', {
              lat: latitude,
              lon: longitude,
              accuracy: accuracy,
              timestamp: position.timestamp
            });
          }

          // Check if accuracy is poor (> 100 meters)
          if (accuracy > 100) {
            console.warn('Location accuracy is poor:', accuracy, 'meters');
          }

          try {
            // Use free reverse geocoding service (nominatim) with zoom parameter for better accuracy
            const geocodeUrl = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=18&addressdetails=1`;
            console.log('Geocoding URL:', geocodeUrl);

            const response = await fetch(geocodeUrl, {
              headers: {
                'User-Agent': 'TrivanaApp/1.0 (Mental Health App)'
              }
            });
            const data = await response.json();
            console.log('Geocoding result:', JSON.stringify(data, null, 2));

            if (data.address) {
              const addr = data.address;
              const houseNumber = addr.house_number || '';
              const road = addr.road || addr.street || '';
              setStreetAddress(`${houseNumber} ${road}`.trim());
              setCity(addr.city || addr.town || addr.village || addr.hamlet || '');
              setState(addr.state || addr.province || addr.region || addr.state_district || '');
              setZipCode(addr.postcode || '');
              setCountry(addr.country || 'United States');

              const accuracyWarning = accuracy > 100
                ? `\n\nNote: Location accuracy is ${Math.round(accuracy)}m. Please verify the address is correct.`
                : '';

              Alert.alert(
                'Address Found!',
                `Location: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}\nCity: ${addr.city || addr.town || 'Unknown'}, ${addr.state || 'Unknown'}${accuracyWarning}\n\nPlease review and make any necessary corrections.`
              );
            } else {
              Alert.alert(
                'Location Found',
                `We found your location at ${latitude.toFixed(4)}, ${longitude.toFixed(4)} but couldn't find a detailed address. Please enter your address manually.`
              );
            }
          } catch (error) {
            console.error('Reverse geocoding failed:', error);
            Alert.alert(
              'Location Found',
              `Coordinates: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}\n\nCouldn't convert to address. Please enter manually.`
            );
          }

          setGettingLocation(false);
        },
        (error) => {
          console.error('Location error:', error);
          setGettingLocation(false);

          let errorMessage = 'Unable to get your current location. ';
          if (error.code === 1) {
            errorMessage += 'Location permission was denied.';
          } else if (error.code === 2) {
            errorMessage += 'Location is currently unavailable.';
          } else if (error.code === 3) {
            errorMessage += 'Location request timed out. Please try again or enter your address manually.';
          } else {
            errorMessage += 'Please enter your address manually.';
          }

          Alert.alert('Location Error', errorMessage);
        },
        {
          enableHighAccuracy: true,
          timeout: Platform.OS === 'ios' ? 45000 : 30000,
          maximumAge: 0,
          distanceFilter: 0,
        }
      );
    } catch (error) {
      setGettingLocation(false);
      Alert.alert(
        'Location Error',
        'Unable to access location services. Please enter your address manually.'
      );
    }
  };

  const validateForm = (): boolean => {
    let isValid = true;
    
    // Reset errors
    setStreetError('');
    setCityError('');
    setStateError('');
    setZipError('');

    // Validate street address
    if (!streetAddress.trim()) {
      setStreetError('Street address is required');
      isValid = false;
    }

    // Validate city
    if (!city.trim()) {
      setCityError('City is required');
      isValid = false;
    }

    // Validate state
    if (!state.trim()) {
      setStateError('State/Province is required');
      isValid = false;
    }

    // Validate zip code
    if (!zipCode.trim()) {
      setZipError('ZIP/Postal code is required');
      isValid = false;
    } else if (!/^\d{5}(-\d{4})?$/.test(zipCode.trim())) {
      setZipError('Please enter a valid ZIP code (12345 or 12345-6789)');
      isValid = false;
    }

    return isValid;
  };

  const handleContinue = async () => {
    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      // Get latitude and longitude from address using geocoding
      const fullAddress = `${streetAddress}, ${city}, ${state} ${zipCode}, ${country}`;
      let latitude = null;
      let longitude = null;

      try {
        const response = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fullAddress)}&limit=1&addressdetails=1`,
          {
            headers: {
              'User-Agent': 'TrivanaApp/1.0 (Mental Health App)'
            }
          }
        );
        const data = await response.json();
        
        if (data && data[0]) {
          latitude = parseFloat(data[0].lat);
          longitude = parseFloat(data[0].lon);
        }
      } catch (geocodeError) {
        console.warn('Geocoding failed, proceeding without coordinates:', geocodeError);
      }

      // Save address data to backend
      const addressData = {
        streetAddress: streetAddress.trim(),
        apartmentUnit: apartmentUnit.trim() || undefined,
        city: city.trim(),
        state: state.trim(),
        zipCode: zipCode.trim(),
        country: country.trim(),
        latitude,
        longitude
      };

      try {
        await authAPI.updateAddress(addressData);
        
        // Auto-store home location for tracking
        await AutoTrackingService.setHomeLocationFromSignupData(addressData);
        
        // Navigate to next screen
        navigation.navigate('SignupStep3', {
          ...signupData,
          address: addressData,
        } as any);
      } catch (apiError) {
        console.error('Failed to save address:', apiError);
        Alert.alert(
          'Error',
          'Failed to save your address. Please check your connection and try again.'
        );
        setLoading(false);
        return;
      }
    } catch (error) {
      console.error('Address processing error:', error);
      Alert.alert(
        'Error',
        'Something went wrong while processing your address. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar
        barStyle="light-content"
        backgroundColor={Platform.OS === 'android' ? '#6366F1' : 'transparent'}
        translucent={Platform.OS === 'ios'}
      />
      
      {/* Background Gradient */}
      <LinearGradient
        colors={[
          '#6366F1', // Modern indigo
          '#8B5CF6', // Vibrant purple  
          '#EC4899', // Bright pink
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      
      {/* Animated background shapes */}
      <View style={styles.backgroundShapes}>
        <View style={styles.shape1} />
        <View style={styles.shape2} />
        <View style={styles.shape3} />
      </View>
      
      <SafeAreaView style={styles.safeArea}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Icon name="chevron-back" size={28} color="rgba(255, 255, 255, 0.9)" />
          </TouchableOpacity>
        </View>

        {/* Mascot Section */}
        <View style={styles.mascotSection}>
          <Animated.View
            style={[
              styles.mascotContainer,
              {
                opacity: mascotOpacity,
                transform: [
                  { scale: mascotScale },
                  { translateY: floatAnim }
                ]
              }
            ]}
          >
            <View style={styles.mascotGlow}>
              <Image
                source={require('../../assets/images/mascot.png')}
                style={styles.mascotImage}
                resizeMode="contain"
              />
            </View>
          </Animated.View>
        </View>
        
        {/* Content Section with Keyboard Handling */}
        <KeyboardAvoidingView 
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
        >
          <ScrollView 
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <Animated.View
              style={[
                styles.content,
                {
                  opacity: fadeAnim,
                  transform: [{ translateY: slideAnim }]
                }
              ]}
            >
              <View style={styles.titleSection}>
                <Text style={styles.title}>Your Home Address</Text>
                <Text style={styles.subtitle}>
                  Help us personalize your experience with location-based insights
                </Text>
              </View>
              
              <View style={styles.form}>
                {/* Location Button */}
                <TouchableOpacity
                  onPress={getCurrentLocation}
                  style={styles.locationButton}
                  disabled={gettingLocation}
                >
                  <Icon 
                    name={gettingLocation ? "refresh" : "location"} 
                    size={20} 
                    color="#6366F1" 
                    style={gettingLocation ? styles.spinning : {}}
                  />
                  <Text style={styles.locationButtonText}>
                    {gettingLocation ? 'Getting Location...' : 'Use Current Location'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.divider}>
                  <View style={styles.dividerLine} />
                  <Text style={styles.dividerText}>or enter manually</Text>
                  <View style={styles.dividerLine} />
                </View>

                <View style={styles.inputContainer}>
                  <Input
                    label="Street Address"
                    placeholder="123 Main Street"
                    value={streetAddress}
                    onChangeText={(text) => {
                      setStreetAddress(text);
                      setStreetError('');
                    }}
                    leftIcon="home-outline"
                    error={streetError}
                    required
                  />
                  
                  <Input
                    label="Apartment, Suite, Unit (Optional)"
                    placeholder="Apt 4B, Suite 100, etc."
                    value={apartmentUnit}
                    onChangeText={setApartmentUnit}
                    leftIcon="business-outline"
                  />
                  
                  <View style={styles.row}>
                    <View style={styles.halfWidth}>
                      <Input
                        label="City"
                        placeholder="New York"
                        value={city}
                        onChangeText={(text) => {
                          setCity(text);
                          setCityError('');
                        }}
                        leftIcon="location-outline"
                        error={cityError}
                        required
                      />
                    </View>
                    
                    <View style={styles.halfWidth}>
                      <Input
                        label="State/Province"
                        placeholder="NY"
                        value={state}
                        onChangeText={(text) => {
                          setState(text);
                          setStateError('');
                        }}
                        leftIcon="map-outline"
                        error={stateError}
                        required
                      />
                    </View>
                  </View>
                  
                  <View style={styles.row}>
                    <View style={styles.halfWidth}>
                      <Input
                        label="ZIP/Postal Code"
                        placeholder="12345"
                        value={zipCode}
                        onChangeText={(text) => {
                          setZipCode(text);
                          setZipError('');
                        }}
                        keyboardType="numeric"
                        leftIcon="mail-outline"
                        error={zipError}
                        required
                      />
                    </View>
                    
                    <View style={styles.halfWidth}>
                      <Input
                        label="Country"
                        placeholder="United States"
                        value={country}
                        onChangeText={setCountry}
                        leftIcon="globe-outline"
                      />
                    </View>
                  </View>
                </View>
              </View>
              
              <View style={styles.buttonSection}>
                <LinearGradient
                  colors={['rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.85)']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.continueButtonGradient}
                >
                  <TouchableOpacity
                    onPress={handleContinue}
                    style={[styles.continueButton, loading && styles.continueButtonDisabled]}
                    activeOpacity={0.8}
                    disabled={loading}
                  >
                    <Text style={styles.continueButtonText}>
                      {loading ? 'Processing...' : 'Continue'}
                    </Text>
                    <Icon name="chevron-forward" size={20} color="#6366F1" />
                  </TouchableOpacity>
                </LinearGradient>
              </View>
            </Animated.View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  backgroundShapes: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 1,
  },
  shape1: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.15,
    right: -70,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  shape2: {
    position: 'absolute',
    bottom: SCREEN_HEIGHT * 0.3,
    left: -60,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  shape3: {
    position: 'absolute',
    top: SCREEN_HEIGHT * 0.4,
    right: SCREEN_WIDTH * 0.1,
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
  },
  safeArea: {
    flex: 1,
    zIndex: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: isSmallDevice ? 6 : 8,
    paddingBottom: isSmallDevice ? 8 : 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotSection: {
    alignItems: 'center',
    paddingVertical: isSmallDevice ? 2 : 4,
    marginTop: isSmallDevice ? 0 : (isTablet ? 12 : 4),
  },
  mascotContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotGlow: {
    padding: isSmallDevice ? 8 : 10,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#fff',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    elevation: 8,
  },
  mascotImage: {
    width: isSmallDevice ? 45 : (isTablet ? 85 : 60),
    height: isSmallDevice ? 45 : (isTablet ? 85 : 60),
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: isSmallDevice ? 8 : 16,
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.42 : SCREEN_HEIGHT * 0.48,
  },
  content: {
    flex: 1,
    paddingHorizontal: isSmallDevice ? 14 : 18,
    justifyContent: 'space-between',
    minHeight: isSmallDevice ? SCREEN_HEIGHT * 0.38 : SCREEN_HEIGHT * 0.44,
  },
  titleSection: {
    alignItems: 'center',
    marginBottom: isSmallDevice ? 6 : 10,
    paddingHorizontal: isSmallDevice ? 10 : 14,
  },
  title: {
    fontSize: isSmallDevice ? 18 : (isTablet ? 26 : 22),
    fontWeight: '900',
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: isSmallDevice ? 3 : 5,
    letterSpacing: -0.5,
    textShadowColor: 'rgba(255, 255, 255, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  subtitle: {
    fontSize: isSmallDevice ? 10 : (isTablet ? 14 : 12),
    fontWeight: '500',
    color: 'rgba(255, 255, 255, 0.85)',
    textAlign: 'center',
    lineHeight: isSmallDevice ? 13 : (isTablet ? 18 : 15),
    letterSpacing: 0.2,
  },
  form: {
    flex: 1,
    justifyContent: 'center',
    paddingVertical: isSmallDevice ? 4 : 8,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    paddingVertical: isSmallDevice ? 8 : 10,
    paddingHorizontal: isSmallDevice ? 14 : 18,
    borderRadius: 20,
    marginBottom: isSmallDevice ? 8 : 12,
  },
  locationButtonText: {
    fontSize: isSmallDevice ? 13 : 14,
    fontWeight: '600',
    color: '#6366F1',
    marginLeft: 8,
  },
  spinning: {
    transform: [{ rotate: '360deg' }],
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: isSmallDevice ? 6 : 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  dividerText: {
    fontSize: isSmallDevice ? 11 : 12,
    color: 'rgba(255, 255, 255, 0.7)',
    marginHorizontal: isSmallDevice ? 8 : 10,
    fontWeight: '500',
  },
  inputContainer: {
    gap: isSmallDevice ? 4 : 6,
  },
  row: {
    flexDirection: 'row',
    gap: isSmallDevice ? 6 : 8,
  },
  halfWidth: {
    flex: 1,
  },
  buttonSection: {
    paddingTop: isSmallDevice ? 6 : 10,
    paddingBottom: isSmallDevice ? 2 : 6,
    marginTop: isSmallDevice ? 2 : 6,
  },
  continueButtonGradient: {
    borderRadius: 28,
    shadowColor: 'rgba(0, 0, 0, 0.2)',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 8,
  },
  continueButton: {
    flexDirection: 'row',
    paddingVertical: isSmallDevice ? 12 : 14,
    paddingHorizontal: isSmallDevice ? 24 : 28,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: isSmallDevice ? 44 : 48,
  },
  continueButtonDisabled: {
    opacity: 0.6,
  },
  continueButtonText: {
    fontSize: isSmallDevice ? 16 : 17,
    fontWeight: '800',
    color: '#6366F1',
    letterSpacing: 0.5,
    marginRight: 8,
  },
});

export default AddressScreen;