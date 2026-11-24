import type { CountriesEnum, GeoLocation } from '#types/gql';

import { countries } from '#constants';

export const useCountry = () => {
  // State to store allowed countries
  const allowedCountries = useState<CountriesEnum[] | null>('allowedCountries', () => ['KE']);
  const isLoadingAllowedCountries = useState<boolean>('isLoadingAllowedCountries', () => false);

  // State to store the countries to be shown - init with static countries
  const countriesToShow = useState<GeoLocation[]>('countriesToShow', () => countries.filter((country) => country.code === 'KE'));

  // State to store states for each country state
  const countryStatesDict = useState<{ [code: string]: GeoLocation[] }>('countryStatesDict', () => ({}));
  const isLoadingCountryStates = useState<{ [code: string]: boolean }>('isLoadingCountryStates', () => ({}));

  // Function to get allowed countries from API
  async function getAllowedCountries() {
    if (isLoadingAllowedCountries.value) return;
    allowedCountries.value = ['KE'];
    countriesToShow.value = countries.filter((country) => country.code === 'KE');
  }

  // Function to get states for a specific country from API - once
  async function getStatesForCountry(countryCode: CountriesEnum) {
    if (countryStatesDict.value[countryCode] || isLoadingCountryStates.value[countryCode]) return;
    isLoadingCountryStates.value[countryCode] = true;
    countryStatesDict.value[countryCode] = [];
    isLoadingCountryStates.value[countryCode] = false;
  }

  return {
    getAllowedCountries,
    countriesToShow,
    getStatesForCountry,
    countryStatesDict,
  };
};
