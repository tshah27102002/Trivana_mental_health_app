import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  StatusBar,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  Switch,
  ActivityIndicator
} from 'react-native';
import { useAuth } from '../../contexts';
import { SafeScreen } from '../../components/common';
import LinearGradient from 'react-native-linear-gradient';
import Icon from 'react-native-vector-icons/Ionicons';
import { useNavigation } from '@react-navigation/native';
import { authAPI, userAPI } from '../../services/api';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

interface EditableUserData {
  // Basic Information
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string;
  dateOfBirth: string;
  gender: string;

  // Educational Information
  institution: string;
  major: string;
  yearOfStudy: string;
  studentId: string;

  // Emergency Contact
  emergencyContactName: string;
  emergencyContactPhone: string;
  emergencyContactRelation: string;

  // Preferences
  communicationStyle: string;
  notificationFrequency: string;
  shareDataForResearch: boolean;
  receiveReminders: boolean;
}

const EditProfileScreen: React.FC = () => {
  const { user: authUser, setUser } = useAuth();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();

  // iOS Design Colors
  const IOS_COLORS = {
    primary: '#6366F1',
    secondary: '#8B5CF6',
    background: '#F8FAFC',
    surface: '#FFFFFF',
    text: '#0F172A',
    textSecondary: '#475569',
    textMuted: '#94A3B8',
    border: '#E2E8F0',
    error: '#EF4444',
  };

  // Form states with comprehensive user data - will be populated from API
  const [formData, setFormData] = useState<EditableUserData>({
    firstName: '',
    lastName: '',
    email: '',
    phoneNumber: '',
    dateOfBirth: '',
    gender: '',
    institution: '',
    major: '',
    yearOfStudy: '',
    studentId: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    emergencyContactRelation: '',
    communicationStyle: 'friendly',
    notificationFrequency: 'daily',
    shareDataForResearch: false,
    receiveReminders: true,
  });

  const [loading, setLoading] = useState(false);
  const [dataLoading, setDataLoading] = useState(true);
  const [activeSection, setActiveSection] = useState<string>('basic');

  // Error states
  const [errors, setErrors] = useState<Partial<EditableUserData>>({});

  const sections = [
    { id: 'basic', title: 'Basic Info', icon: 'person-outline' },
    { id: 'education', title: 'Education', icon: 'school-outline' },
    { id: 'emergency', title: 'Emergency Contact', icon: 'medical-outline' },
    { id: 'preferences', title: 'Preferences', icon: 'settings-outline' },
  ];

  const genderOptions = ['male', 'female', 'non-binary', 'prefer-not-to-say', 'other'];
  const yearOptions = ['freshman', 'sophomore', 'junior', 'senior', '5th-year', 'graduate', 'phd', 'high-school'];
  const relationOptions = ['Parent', 'Sibling', 'Spouse/Partner', 'Friend', 'Other'];
  const communicationOptions = ['friendly', 'professional', 'gentle', 'motivational'];
  const notificationOptions = ['daily', 'few-times-week', 'weekly', 'on-demand', 'emergency-only'];

  // Fetch user profile data on component mount
  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      setDataLoading(true);

      console.log('AuthUser available:', authUser); // Debug log
      console.log('AuthUser birthDate:', authUser?.birthDate); // Debug birthDate

      // Helper function to format date as DD/MM/YYYY
      const formatDateDDMMYYYY = (dateValue: string | Date | null | undefined): string => {
        if (!dateValue) return '';
        try {
          const date = new Date(dateValue);
          if (isNaN(date.getTime())) return '';
          const day = String(date.getDate()).padStart(2, '0');
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const year = date.getFullYear();
          return `${day}/${month}/${year}`;
        } catch {
          return '';
        }
      };

      // Start with authUser data as base, including birthDate if available
      let baseData = {
        firstName: authUser?.firstName || '',
        lastName: authUser?.lastName || '',
        email: authUser?.email || '',
        phoneNumber: authUser?.phoneNumber || '',
        dateOfBirth: formatDateDDMMYYYY(authUser?.birthDate),
        gender: authUser?.gender || '',
        institution: authUser?.institutionName || '',
        major: authUser?.major || '',
        yearOfStudy: authUser?.currentYear || '',
        studentId: '',
        emergencyContactName: '',
        emergencyContactPhone: '',
        emergencyContactRelation: '',
        communicationStyle: authUser?.communicationStyle || 'friendly',
        notificationFrequency: authUser?.notificationFrequency || 'daily',
        shareDataForResearch: false,
        receiveReminders: true,
      };

      // Try to get additional data from API
      try {
        console.log('Attempting to fetch from API...');
        const response = await userAPI.getProfile();
        console.log('API response:', response);

        if (response.success && response.data && response.data.user) {
          const apiData = response.data.user; // API returns data at response.data.user
          console.log('API user data:', apiData);
          console.log('Phone number from API:', apiData.phoneNumber);
          console.log('Birth date from API (raw):', apiData.birthDate);
          console.log('Birth date type:', typeof apiData.birthDate);

          // Debug: Test formatting
          const formattedBirthDate = formatDateDDMMYYYY(apiData.birthDate);
          console.log('Birth date formatted:', formattedBirthDate);

          // Merge API data with base data using correct field names from backend
          baseData = {
            ...baseData,
            firstName: apiData.firstName || baseData.firstName,
            lastName: apiData.lastName || baseData.lastName,
            email: apiData.email || baseData.email,
            phoneNumber: apiData.phoneNumber || baseData.phoneNumber,
            dateOfBirth: formattedBirthDate || baseData.dateOfBirth,
            gender: apiData.gender || '',
            institution: apiData.institutionName || '',
            major: apiData.major || '',
            yearOfStudy: apiData.currentYear || '',
            studentId: '', // Not in backend model yet
            emergencyContactName: '', // Not in backend model yet
            emergencyContactPhone: '', // Not in backend model yet
            emergencyContactRelation: '', // Not in backend model yet
            communicationStyle: apiData.communicationStyle || 'friendly',
            notificationFrequency: apiData.notificationFrequency || 'daily',
            shareDataForResearch: false, // Not in backend model yet
            receiveReminders: true, // Not in backend model yet
          };
        }
      } catch (apiError) {
        console.warn('API call failed, using authUser data only:', apiError);
      }

      console.log('Final form data to set:', baseData);
      setFormData(baseData);

    } catch (error: any) {
      console.error('Error in fetchUserProfile:', error);

      // Fallback to just authUser data with proper date formatting
      if (authUser) {
        // Define format function for fallback
        const formatDateDDMMYYYY = (dateValue: string | Date | null | undefined): string => {
          if (!dateValue) return '';
          try {
            const date = new Date(dateValue);
            if (isNaN(date.getTime())) return '';
            const day = String(date.getDate()).padStart(2, '0');
            const month = String(date.getMonth() + 1).padStart(2, '0');
            const year = date.getFullYear();
            return `${day}/${month}/${year}`;
          } catch {
            return '';
          }
        };

        setFormData({
          firstName: authUser.firstName || '',
          lastName: authUser.lastName || '',
          email: authUser.email || '',
          phoneNumber: authUser.phoneNumber || '',
          dateOfBirth: formatDateDDMMYYYY(authUser.birthDate),
          gender: authUser.gender || '',
          institution: authUser.institutionName || '',
          major: authUser.major || '',
          yearOfStudy: authUser.currentYear || '',
          studentId: '',
          emergencyContactName: '',
          emergencyContactPhone: '',
          emergencyContactRelation: '',
          communicationStyle: authUser.communicationStyle || 'friendly',
          notificationFrequency: authUser.notificationFrequency || 'daily',
          shareDataForResearch: false,
          receiveReminders: true,
        });
      }
    } finally {
      setDataLoading(false);
    }
  };

  const updateFormData = (field: keyof EditableUserData, value: any) => {
    setFormData(prev => ({ ...prev, [field]: value }));
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }));
    }
  };

  const validateForm = (): boolean => {
    const newErrors: Partial<EditableUserData> = {};
    let isValid = true;

    // Basic validation
    if (!formData.firstName.trim()) {
      newErrors.firstName = 'First name is required';
      isValid = false;
    }
    if (!formData.lastName.trim()) {
      newErrors.lastName = 'Last name is required';
      isValid = false;
    }
    if (!formData.email.trim()) {
      newErrors.email = 'Email is required';
      isValid = false;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      newErrors.email = 'Please enter a valid email address';
      isValid = false;
    }
    if (formData.phoneNumber && !/^\+?[\d\s\-\(\)]+$/.test(formData.phoneNumber)) {
      newErrors.phoneNumber = 'Please enter a valid phone number';
      isValid = false;
    }

    setErrors(newErrors);
    return isValid;
  };

  const handleSave = async () => {
    if (!validateForm()) {
      Alert.alert('Validation Error', 'Please check your information and try again.');
      return;
    }

    setLoading(true);

    try {
      // Map frontend field names to backend field names
      const backendData = {
        firstName: formData.firstName,
        lastName: formData.lastName,
        phoneNumber: formData.phoneNumber,
        birthDate: formData.dateOfBirth ? new Date(formData.dateOfBirth) : undefined,
        gender: formData.gender,
        institutionName: formData.institution, // Map institution to institutionName
        major: formData.major,
        currentYear: formData.yearOfStudy, // Map yearOfStudy to currentYear
        communicationStyle: formData.communicationStyle,
        notificationFrequency: formData.notificationFrequency,
      };

      const response = await userAPI.updateProfile(backendData);

      if (response.success) {
        const updatedUser = {
          ...authUser,
          firstName: formData.firstName.trim(),
          lastName: formData.lastName.trim(),
          email: formData.email.trim().toLowerCase()
        };
        setUser(updatedUser);

        Alert.alert(
          'Success',
          'Your profile has been updated successfully!',
          [{ text: 'OK', onPress: () => navigation.goBack() }]
        );
      } else {
        throw new Error(response.message || 'Failed to update profile');
      }
    } catch (error: any) {
      console.error('Profile update error:', error);
      Alert.alert(
        'Error',
        error.response?.data?.message || error.message || 'Failed to update profile. Please try again.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCancel = () => {
    navigation.goBack();
  };

  const renderSectionTabs = () => (
    <View style={styles.sectionTabs}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
        {sections.map((section) => (
          <TouchableOpacity
            key={section.id}
            style={[styles.tab, activeSection === section.id && styles.activeTab]}
            onPress={() => setActiveSection(section.id)}
            activeOpacity={0.7}
          >
            <Icon
              name={section.icon}
              size={20}
              color={activeSection === section.id ? '#6366F1' : 'rgba(255, 255, 255, 0.7)'}
            />
            <Text style={[styles.tabText, activeSection === section.id && styles.activeTabText]}>
              {section.title}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderInput = (
    label: string,
    field: keyof EditableUserData,
    placeholder: string,
    keyboardType: 'default' | 'email-address' | 'phone-pad' = 'default',
    autoCapitalize: 'none' | 'sentences' | 'words' | 'characters' = 'words'
  ) => (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{label}</Text>
      <LinearGradient
        colors={['rgba(255, 255, 255, 0.15)', 'rgba(255, 255, 255, 0.05)']}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[styles.inputGradient, errors[field] ? styles.inputError : null]}
      >
        <TextInput
          style={styles.textInput}
          value={formData[field] as string}
          onChangeText={(value) => updateFormData(field, value)}
          placeholder={placeholder}
          placeholderTextColor="rgba(255, 255, 255, 0.5)"
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
        />
      </LinearGradient>
      {errors[field] && <Text style={styles.errorText}>{errors[field] as string}</Text>}
    </View>
  );

  const renderPicker = (label: string, field: keyof EditableUserData, options: string[]) => (
    <View style={styles.inputContainer}>
      <Text style={styles.inputLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.pickerContainer}>
        {options.map((option) => (
          <TouchableOpacity
            key={option}
            style={[
              styles.pickerOption,
              (formData[field] as string) === option && styles.pickerOptionSelected
            ]}
            onPress={() => updateFormData(field, option)}
            activeOpacity={0.7}
          >
            <Text style={[
              styles.pickerOptionText,
              (formData[field] as string) === option && styles.pickerOptionTextSelected
            ]}>
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderSwitch = (label: string, field: keyof EditableUserData, description?: string) => (
    <View style={styles.switchContainer}>
      <View style={styles.switchLabelContainer}>
        <Text style={styles.switchLabel}>{label}</Text>
        {description && <Text style={styles.switchDescription}>{description}</Text>}
      </View>
      <Switch
        value={formData[field] as boolean}
        onValueChange={(value) => updateFormData(field, value)}
        trackColor={{ false: 'rgba(255, 255, 255, 0.2)', true: '#6366F1' }}
        thumbColor={'#FFFFFF'}
      />
    </View>
  );

  const renderActiveSection = () => {
    // Debug log to see current form data
    console.log('Rendering form with data:', {
      firstName: formData.firstName,
      lastName: formData.lastName,
      email: formData.email
    });

    switch (activeSection) {
      case 'basic':
        return (
          <View style={styles.sectionContent}>
            <Text style={styles.sectionTitle}>Basic Information</Text>
            {renderInput('First Name', 'firstName', 'Enter your first name')}
            {renderInput('Last Name', 'lastName', 'Enter your last name')}
            {renderInput('Email Address', 'email', 'Enter your email', 'email-address', 'none')}
            {renderInput('Phone Number', 'phoneNumber', 'Enter your phone number', 'phone-pad')}
            {renderInput('Date of Birth', 'dateOfBirth', 'DD/MM/YYYY')}
            {renderPicker('Gender', 'gender', genderOptions)}
          </View>
        );
      case 'education':
        return (
          <View style={styles.sectionContent}>
            <Text style={styles.sectionTitle}>Educational Information</Text>
            {renderInput('Institution/University', 'institution', 'Enter your institution name')}
            {renderInput('Major/Field of Study', 'major', 'Enter your major')}
            {renderPicker('Year of Study', 'yearOfStudy', yearOptions)}
            {renderInput('Student ID (Optional)', 'studentId', 'Enter your student ID')}
          </View>
        );
      case 'emergency':
        return (
          <View style={styles.sectionContent}>
            <Text style={styles.sectionTitle}>Emergency Contact</Text>
            {renderInput('Contact Name', 'emergencyContactName', 'Enter contact name')}
            {renderInput('Contact Phone', 'emergencyContactPhone', 'Enter contact phone', 'phone-pad')}
            {renderPicker('Relationship', 'emergencyContactRelation', relationOptions)}
          </View>
        );
      case 'preferences':
        return (
          <View style={styles.sectionContent}>
            <Text style={styles.sectionTitle}>Preferences</Text>
            {renderPicker('Communication Style', 'communicationStyle', communicationOptions)}
            {renderPicker('Notification Frequency', 'notificationFrequency', notificationOptions)}
            {renderSwitch(
              'Share Data for Research',
              'shareDataForResearch',
              'Help improve our services by sharing anonymous data'
            )}
            {renderSwitch(
              'Receive Reminders',
              'receiveReminders',
              'Get helpful reminders and wellness tips'
            )}
          </View>
        );
      default:
        return null;
    }
  };

  // ===== iOS RENDERERS =====
  const renderIOSSectionTabs = () => (
    <View style={iosStyles.sectionTabs}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={iosStyles.tabsContainer}>
        {sections.map((section) => (
          <TouchableOpacity
            key={section.id}
            style={[iosStyles.tab, activeSection === section.id && iosStyles.activeTab]}
            onPress={() => setActiveSection(section.id)}
            activeOpacity={0.7}
          >
            <Icon
              name={section.icon}
              size={18}
              color={activeSection === section.id ? '#FFFFFF' : IOS_COLORS.primary}
            />
            <Text style={[iosStyles.tabText, activeSection === section.id && iosStyles.activeTabText]}>
              {section.title}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderIOSInput = (
    label: string,
    field: keyof EditableUserData,
    placeholder: string,
    keyboardType: 'default' | 'email-address' | 'phone-pad' = 'default',
    autoCapitalize: 'none' | 'sentences' | 'words' | 'characters' = 'words'
  ) => (
    <View style={iosStyles.inputContainer}>
      <Text style={iosStyles.inputLabel}>{label}</Text>
      <View style={[iosStyles.inputWrapper, errors[field] ? iosStyles.inputError : null]}>
        <TextInput
          style={iosStyles.textInput}
          value={formData[field] as string}
          onChangeText={(value) => updateFormData(field, value)}
          placeholder={placeholder}
          placeholderTextColor={IOS_COLORS.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          autoCorrect={false}
        />
      </View>
      {errors[field] && <Text style={iosStyles.errorText}>{errors[field] as string}</Text>}
    </View>
  );

  const renderIOSPicker = (label: string, field: keyof EditableUserData, options: string[]) => (
    <View style={iosStyles.inputContainer}>
      <Text style={iosStyles.inputLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={iosStyles.pickerContainer}>
        {options.map((option) => (
          <TouchableOpacity
            key={option}
            style={[
              iosStyles.pickerOption,
              (formData[field] as string) === option && iosStyles.pickerOptionSelected
            ]}
            onPress={() => updateFormData(field, option)}
            activeOpacity={0.7}
          >
            <Text style={[
              iosStyles.pickerOptionText,
              (formData[field] as string) === option && iosStyles.pickerOptionTextSelected
            ]}>
              {option}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );

  const renderIOSSwitch = (label: string, field: keyof EditableUserData, description?: string) => (
    <View style={iosStyles.switchContainer}>
      <View style={iosStyles.switchLabelContainer}>
        <Text style={iosStyles.switchLabel}>{label}</Text>
        {description && <Text style={iosStyles.switchDescription}>{description}</Text>}
      </View>
      <Switch
        value={formData[field] as boolean}
        onValueChange={(value) => updateFormData(field, value)}
        trackColor={{ false: '#E2E8F0', true: IOS_COLORS.primary }}
        thumbColor={'#FFFFFF'}
        ios_backgroundColor="#E2E8F0"
      />
    </View>
  );

  const renderIOSActiveSection = () => {
    switch (activeSection) {
      case 'basic':
        return (
          <View style={iosStyles.sectionContent}>
            <Text style={iosStyles.sectionTitle}>Basic Information</Text>
            {renderIOSInput('First Name', 'firstName', 'Enter your first name')}
            {renderIOSInput('Last Name', 'lastName', 'Enter your last name')}
            {renderIOSInput('Email Address', 'email', 'Enter your email', 'email-address', 'none')}
            {renderIOSInput('Phone Number', 'phoneNumber', 'Enter your phone number', 'phone-pad')}
            {renderIOSInput('Date of Birth', 'dateOfBirth', 'DD/MM/YYYY')}
            {renderIOSPicker('Gender', 'gender', genderOptions)}
          </View>
        );
      case 'education':
        return (
          <View style={iosStyles.sectionContent}>
            <Text style={iosStyles.sectionTitle}>Educational Information</Text>
            {renderIOSInput('Institution/University', 'institution', 'Enter your institution name')}
            {renderIOSInput('Major/Field of Study', 'major', 'Enter your major')}
            {renderIOSPicker('Year of Study', 'yearOfStudy', yearOptions)}
            {renderIOSInput('Student ID (Optional)', 'studentId', 'Enter your student ID')}
          </View>
        );
      case 'emergency':
        return (
          <View style={iosStyles.sectionContent}>
            <Text style={iosStyles.sectionTitle}>Emergency Contact</Text>
            {renderIOSInput('Contact Name', 'emergencyContactName', 'Enter contact name')}
            {renderIOSInput('Contact Phone', 'emergencyContactPhone', 'Enter contact phone', 'phone-pad')}
            {renderIOSPicker('Relationship', 'emergencyContactRelation', relationOptions)}
          </View>
        );
      case 'preferences':
        return (
          <View style={iosStyles.sectionContent}>
            <Text style={iosStyles.sectionTitle}>Preferences</Text>
            {renderIOSPicker('Communication Style', 'communicationStyle', communicationOptions)}
            {renderIOSPicker('Notification Frequency', 'notificationFrequency', notificationOptions)}
            {renderIOSSwitch('Share Data for Research', 'shareDataForResearch', 'Help improve our services')}
            {renderIOSSwitch('Receive Reminders', 'receiveReminders', 'Get helpful wellness tips')}
          </View>
        );
      default:
        return null;
    }
  };

  // ===== iOS LOADING =====
  if (dataLoading && Platform.OS === 'ios') {
    return (
      <View style={[iosStyles.container, { paddingTop: insets.top }]}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={iosStyles.loadingContainer}>
          <ActivityIndicator size="large" color={IOS_COLORS.primary} />
          <Text style={iosStyles.loadingText}>Loading profile data...</Text>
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
          <TouchableOpacity style={iosStyles.backButton} onPress={handleCancel} activeOpacity={0.7}>
            <Icon name="chevron-back" size={24} color={IOS_COLORS.primary} />
          </TouchableOpacity>
          <Text style={iosStyles.headerTitle}>Edit Profile</Text>
          <TouchableOpacity
            style={[iosStyles.saveButton, loading && iosStyles.saveButtonDisabled]}
            onPress={handleSave}
            activeOpacity={0.7}
            disabled={loading}
          >
            <Text style={[iosStyles.saveButtonText, loading && iosStyles.saveButtonTextDisabled]}>
              {loading ? 'Saving...' : 'Save'}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Section Tabs */}
        {renderIOSSectionTabs()}

        <KeyboardAvoidingView style={iosStyles.keyboardAvoidingView} behavior="padding">
          <ScrollView
            style={iosStyles.scrollView}
            contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {renderIOSActiveSection()}
          </ScrollView>
        </KeyboardAvoidingView>
      </View>
    );
  }

  // ===== ANDROID LOADING =====
  // Show loading screen while fetching data
  if (dataLoading) {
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
            <Text style={styles.loadingText}>Loading profile data...</Text>
          </View>
        </SafeScreen>
      </View>
    );
  }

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
        {/* Fixed Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={handleCancel} activeOpacity={0.7}>
            <Icon name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Edit Profile</Text>
          <TouchableOpacity
            style={[styles.saveButton, loading && styles.saveButtonDisabled]}
            onPress={handleSave}
            activeOpacity={0.7}
            disabled={loading}
          >
            <LinearGradient
              colors={loading ?
                ['rgba(255, 255, 255, 0.3)', 'rgba(255, 255, 255, 0.2)'] :
                ['rgba(255, 255, 255, 0.2)', 'rgba(255, 255, 255, 0.1)']
              }
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.saveButtonGradient}
            >
              <Text style={[styles.saveButtonText, loading && styles.saveButtonTextDisabled]}>
                {loading ? 'Saving...' : 'Save'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Section Tabs */}
        {renderSectionTabs()}

        <KeyboardAvoidingView
          style={styles.keyboardAvoidingView}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            style={styles.scrollView}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {renderActiveSection()}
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
    paddingHorizontal: 24,
  },
  loadingText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#FFFFFF',
    marginTop: 16,
    fontFamily: 'System',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingTop: 20,
    paddingBottom: 16,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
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
  saveButtonTextDisabled: {
    color: 'rgba(255, 255, 255, 0.6)',
  },
  sectionTabs: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  tabsContainer: {
    paddingHorizontal: 8,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginHorizontal: 4,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  activeTab: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.7)',
    marginLeft: 8,
    fontFamily: 'System',
  },
  activeTabText: {
    color: '#6366F1',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 100,
  },
  sectionContent: {
    paddingHorizontal: 24,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 24,
    fontFamily: 'System',
  },
  inputContainer: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 8,
    fontFamily: 'System',
  },
  inputGradient: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  inputError: {
    borderColor: '#EF4444',
  },
  textInput: {
    paddingVertical: 16,
    paddingHorizontal: 20,
    fontSize: 16,
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  errorText: {
    fontSize: 14,
    color: '#EF4444',
    marginTop: 8,
    marginLeft: 4,
    fontFamily: 'System',
  },
  pickerContainer: {
    marginTop: 8,
  },
  pickerOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginRight: 8,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  pickerOptionSelected: {
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.9)',
    fontFamily: 'System',
  },
  pickerOptionTextSelected: {
    color: '#6366F1',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 20,
    marginBottom: 16,
    borderRadius: 16,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  switchLabelContainer: {
    flex: 1,
    marginRight: 16,
  },
  switchLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    fontFamily: 'System',
  },
  switchDescription: {
    fontSize: 14,
    color: 'rgba(255, 255, 255, 0.7)',
    marginTop: 4,
    fontFamily: 'System',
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
  saveButtonTextDisabled: {
    opacity: 0.7,
  },
  sectionTabs: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabsContainer: {
    paddingHorizontal: 16,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginRight: 8,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
  },
  activeTab: {
    backgroundColor: '#6366F1',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#6366F1',
    marginLeft: 6,
    fontFamily: 'System',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  keyboardAvoidingView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  sectionContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 20,
    fontFamily: 'System',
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
  pickerContainer: {
    marginTop: 6,
  },
  pickerOption: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginRight: 8,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  pickerOptionSelected: {
    backgroundColor: '#6366F1',
  },
  pickerOptionText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#475569',
    fontFamily: 'System',
  },
  pickerOptionTextSelected: {
    color: '#FFFFFF',
  },
  switchContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  switchLabelContainer: {
    flex: 1,
    marginRight: 12,
  },
  switchLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#0F172A',
    fontFamily: 'System',
  },
  switchDescription: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    fontFamily: 'System',
  },
});

export default EditProfileScreen;