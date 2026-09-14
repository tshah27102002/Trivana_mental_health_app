import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  TextInput
} from 'react-native';
import { useAuth } from '../../contexts';
import { SafeScreen, Input } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { authAPI } from '../../services/api';
import Geolocation from '@react-native-community/geolocation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const EditAddressScreen: React.FC = () => {
  const { user, setUser } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // iOS Design Colors
  const IOS_COLORS = {
    primary: '#6366F1',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#64748B',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
  };

  // Address form state
  const [streetAddress, setStreetAddress] = useState('');
  const [apartmentUnit, setApartmentUnit] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [zipCode, setZipCode] = useState('');
  const [country, setCountry] = useState('United States');

  const [loading, setLoading] = useState(false);
  const [gettingLocation, setGettingLocation] = useState(false);
  const [initialLoading, setInitialLoading] = useState(true);

  // Validation errors
  const [streetError, setStreetError] = useState('');
  const [cityError, setCityError] = useState('');
  const [stateError, setStateError] = useState('');
  const [zipError, setZipError] = useState('');

  useEffect(() => {
    loadCurrentAddress();
  }, []);

  const loadCurrentAddress = async () => {
    try {
      if (user?.address) {
        const addr = user.address;
        setStreetAddress(addr.streetAddress || '');
        setApartmentUnit(addr.apartmentUnit || '');
        setCity(addr.city || '');
        setState(addr.state || '');
        setZipCode(addr.zipCode || '');
        setCountry(addr.country || 'United States');
      }
    } catch (error) {
      console.error('Error loading address:', error);
    } finally {
      setInitialLoading(false);
    }
  };

  const getCurrentLocation = async () => {
    setGettingLocation(true);

    try {
      Geolocation.getCurrentPosition(
        async (position) => {
          const { latitude, longitude } = position.coords;

          try {
            // Use reverse geocoding to get address from coordinates
            const response = await fetch(
              `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&addressdetails=1`,
              {
                headers: {
                  'User-Agent': 'TrivanaApp/1.0 (Mental Health App)'
                }
              }
            );
            const data = await response.json();

            if (data.address) {
              const addr = data.address;
              const houseNumber = addr.house_number || '';
              const road = addr.road || addr.street || '';
              setStreetAddress(`${houseNumber} ${road}`.trim());
              setCity(addr.city || addr.town || addr.village || addr.hamlet || '');
              setState(addr.state || addr.province || addr.region || '');
              setZipCode(addr.postcode || '');
              setCountry(addr.country || 'United States');
            }
          } catch (error) {
            console.error('Reverse geocoding failed:', error);
            Alert.alert(
              'Location Found',
              `We found your location but couldn't convert it to an address. Please enter your address manually.`
            );
          }

          setGettingLocation(false);
        },
        (error) => {
          console.error('Location error:', error);
          setGettingLocation(false);
          Alert.alert(
            'Location Error',
            'Unable to get your current location. Please enter your address manually.'
          );
        },
        {
          enableHighAccuracy: true,
          timeout: 20000,
          maximumAge: 1000,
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

  const handleSave = async () => {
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

      const response = await authAPI.updateAddress(addressData);

      if (response.success) {
        // Update user context
        if (user) {
          setUser({
            ...user,
            address: response.data.user.address
          });
        }

        Alert.alert(
          'Success',
          'Address updated successfully!',
          [
            {
              text: 'OK',
              onPress: () => navigation.goBack()
            }
          ]
        );
      }
    } catch (error: any) {
      console.error('Failed to save address:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || 'Failed to update address. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  // Helper function for iOS input rendering
  const renderIOSInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    error?: string,
    keyboardType: 'default' | 'numeric' = 'default'
  ) => (
    <View style={iosStyles.inputContainer}>
      <Text style={iosStyles.inputLabel}>{label}</Text>
      <View style={[iosStyles.inputWrapper, error ? iosStyles.inputError : null]}>
        <TextInput
          style={iosStyles.textInput}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={IOS_COLORS.textMuted}
          keyboardType={keyboardType}
          autoCapitalize="words"
          autoCorrect={false}
        />
      </View>
      {error && <Text style={iosStyles.errorText}>{error}</Text>}
    </View>
  );

  // ===== iOS LOADING =====
  if (initialLoading && Platform.OS === 'ios') {
    return (
      <View style={[iosStyles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={iosStyles.loadingContainer}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={iosStyles.loadingText}>Loading address...</Text>
        </View>
      </View>
    );
  }

  // ===== iOS RENDER =====
  if (Platform.OS === 'ios') {
    return (
      <View style={iosStyles.container}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

        {/* iOS Header */}
        <View style={[iosStyles.header, { paddingTop: insets.top + 8 }]}>
          <TouchableOpacity style={iosStyles.backButton} onPress={() => navigation.goBack()} activeOpacity={0.7}>
            <Icon name="chevron-back" size={24} color={IOS_COLORS.primary} />
          </TouchableOpacity>
          <Text style={iosStyles.headerTitle}>Edit Address</Text>
          <TouchableOpacity
            style={[iosStyles.saveButton, loading && iosStyles.saveButtonDisabled]}
            onPress={handleSave}
            activeOpacity={0.7}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={iosStyles.saveButtonText}>Save</Text>
            )}
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView style={iosStyles.keyboardContainer} behavior="padding">
          <ScrollView
            style={iosStyles.scrollView}
            contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={iosStyles.content}>
              {/* Location Button */}
              <TouchableOpacity
                onPress={getCurrentLocation}
                style={iosStyles.locationButton}
                disabled={gettingLocation}
                activeOpacity={0.7}
              >
                <Icon
                  name={gettingLocation ? "refresh" : "location"}
                  size={20}
                  color={IOS_COLORS.primary}
                />
                <Text style={iosStyles.locationButtonText}>
                  {gettingLocation ? 'Getting Location...' : 'Use Current Location'}
                </Text>
              </TouchableOpacity>

              <View style={iosStyles.divider}>
                <View style={iosStyles.dividerLine} />
                <Text style={iosStyles.dividerText}>or enter manually</Text>
                <View style={iosStyles.dividerLine} />
              </View>

              {/* Form */}
              <View style={iosStyles.form}>
                {renderIOSInput('Street Address *', streetAddress, setStreetAddress, 'Enter your street address', streetError)}
                {renderIOSInput('Apartment, Suite, Unit (Optional)', apartmentUnit, setApartmentUnit, 'Apt, suite, unit, etc.')}

                <View style={iosStyles.row}>
                  <View style={iosStyles.halfWidth}>
                    {renderIOSInput('City *', city, setCity, 'City', cityError)}
                  </View>
                  <View style={iosStyles.halfWidth}>
                    {renderIOSInput('State/Province *', state, setState, 'State/Province', stateError)}
                  </View>
                </View>

                <View style={iosStyles.row}>
                  <View style={iosStyles.halfWidth}>
                    {renderIOSInput('ZIP/Postal Code *', zipCode, setZipCode, 'ZIP Code', zipError, 'numeric')}
                  </View>
                  <View style={iosStyles.halfWidth}>
                    {renderIOSInput('Country', country, setCountry, 'Country')}
                  </View>
                </View>
              </View>

              {/* Coordinates Display */}
              {user?.address?.coordinates?.latitude && user?.address?.coordinates?.longitude && (
                <View style={iosStyles.coordinatesContainer}>
                  <Text style={iosStyles.coordinatesTitle}>Current Coordinates:</Text>
                  <Text style={iosStyles.coordinatesText}>
                    Lat: {user.address.coordinates.latitude.toFixed(6)}
                  </Text>
                  <Text style={iosStyles.coordinatesText}>
                    Lng: {user.address.coordinates.longitude.toFixed(6)}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ===== ANDROID LOADING =====
  if (initialLoading) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

        <LinearGradient
          colors={['#6366F1', '#8B5CF6', '#EC4899']}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />

        <SafeScreen backgroundColor="transparent" statusBarStyle="light-content">
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#FFFFFF" />
            <Text style={styles.loadingText}>Loading address...</Text>
          </View>
        </SafeScreen>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="transparent" translucent />

      {/* Background Gradient */}
      <LinearGradient
        colors={['#6366F1', '#8B5CF6', '#EC4899']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />

      <SafeScreen backgroundColor="transparent" statusBarStyle="light-content">
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Icon name="chevron-back" size={24} color="rgba(255, 255, 255, 0.9)" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Edit Address</Text>

          <TouchableOpacity
            onPress={handleSave}
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            disabled={loading}
          >
            <LinearGradient
              colors={
                loading
                  ? ['rgba(255, 255, 255, 0.1)', 'rgba(255, 255, 255, 0.05)']
                  : ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveButtonGradient}
            >
              {loading ? (
                <ActivityIndicator size="small" color="rgba(255, 255, 255, 0.6)" />
              ) : (
                <Text style={styles.saveButtonText}>Save</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>
        </View>

        <KeyboardAvoidingView
          style={styles.keyboardContainer}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            <View style={styles.content}>
              {/* Location Button */}
              <TouchableOpacity
                onPress={getCurrentLocation}
                style={styles.locationButton}
                disabled={gettingLocation}
              >
                <Icon
                  name={gettingLocation ? "refresh" : "location"}
                  size={20}
                  color="rgba(255, 255, 255, 0.9)"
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

              <View style={styles.form}>
                <Input
                  label="Street Address *"
                  value={streetAddress}
                  onChangeText={setStreetAddress}
                  placeholder="Enter your street address"
                  icon="home-outline"
                  error={streetError}
                  autoCapitalize="words"
                />

                <Input
                  label="Apartment, Suite, Unit (Optional)"
                  value={apartmentUnit}
                  onChangeText={setApartmentUnit}
                  placeholder="Apt, suite, unit, etc."
                  icon="business-outline"
                  autoCapitalize="words"
                />

                <View style={styles.row}>
                  <View style={styles.halfWidth}>
                    <Input
                      label="City *"
                      value={city}
                      onChangeText={setCity}
                      placeholder="City"
                      icon="location-outline"
                      error={cityError}
                      autoCapitalize="words"
                    />
                  </View>
                  <View style={styles.halfWidth}>
                    <Input
                      label="State/Province *"
                      value={state}
                      onChangeText={setState}
                      placeholder="State/Province"
                      icon="map-outline"
                      error={stateError}
                      autoCapitalize="words"
                    />
                  </View>
                </View>

                <View style={styles.row}>
                  <View style={styles.halfWidth}>
                    <Input
                      label="ZIP/Postal Code *"
                      value={zipCode}
                      onChangeText={setZipCode}
                      placeholder="ZIP/Postal Code"
                      icon="mail-outline"
                      error={zipError}
                      keyboardType="numeric"
                    />
                  </View>
                  <View style={styles.halfWidth}>
                    <Input
                      label="Country"
                      value={country}
                      onChangeText={setCountry}
                      placeholder="Country"
                      icon="globe-outline"
                      autoCapitalize="words"
                    />
                  </View>
                </View>
              </View>

              {/* Current Coordinates Display */}
              {user?.address?.coordinates?.latitude && user?.address?.coordinates?.longitude && (
                <View style={styles.coordinatesContainer}>
                  <Text style={styles.coordinatesTitle}>Current Coordinates:</Text>
                  <Text style={styles.coordinatesText}>
                    Lat: {user.address.coordinates.latitude.toFixed(6)}
                  </Text>
                  <Text style={styles.coordinatesText}>
                    Lng: {user.address.coordinates.longitude.toFixed(6)}
                  </Text>
                </View>
              )}
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeScreen>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '600',
    fontFamily: 'System',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  saveButton: {
    borderRadius: 20,
    overflow: 'hidden',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonGradient: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderRadius: 20,
  },
  saveButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  content: {
    paddingHorizontal: 24,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    borderRadius: 16,
    marginBottom: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  locationButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  spinning: {
    transform: [{ rotate: '360deg' }],
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 20,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
  },
  dividerText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginHorizontal: 15,
    paddingHorizontal: 10,
    fontFamily: 'System',
  },
  form: {
    gap: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  coordinatesContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  coordinatesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    marginBottom: 8,
    fontFamily: 'System',
  },
  coordinatesText: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
});

// ===== iOS STYLES =====
const iosStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
    marginTop: 16,
    fontFamily: 'System',
  },
  header: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 20,
    paddingBottom: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    color: '#0F172A',
    fontFamily: 'System',
  },
  saveButton: {
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: '#6366F1',
    borderRadius: 8,
    minWidth: 60,
    alignItems: 'center',
  },
  saveButtonDisabled: {
    opacity: 0.6,
  },
  saveButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  keyboardContainer: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  locationButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  locationButtonText: {
    fontSize: 15,
    fontWeight: '600',
    color: '#6366F1',
    marginLeft: 8,
    fontFamily: 'System',
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: {
    fontSize: 13,
    color: '#94A3B8',
    marginHorizontal: 12,
    fontFamily: 'System',
  },
  form: {
    gap: 0,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  halfWidth: {
    flex: 1,
  },
  inputContainer: {
    marginBottom: 18,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 8,
    fontFamily: 'System',
  },
  inputWrapper: {
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  textInput: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    fontSize: 16,
    color: '#0F172A',
    fontFamily: 'System',
  },
  errorText: {
    fontSize: 12,
    color: '#EF4444',
    marginTop: 6,
    fontFamily: 'System',
  },
  coordinatesContainer: {
    marginTop: 20,
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  coordinatesTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 8,
    fontFamily: 'System',
  },
  coordinatesText: {
    fontSize: 13,
    color: '#64748B',
    fontFamily: 'Menlo',
  },
});

export default EditAddressScreen;