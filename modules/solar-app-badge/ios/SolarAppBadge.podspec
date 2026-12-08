Pod::Spec.new do |spec|
  spec.name = 'SolarAppBadge'
  spec.version = '1.0.0'
  spec.summary = 'Sets the SolarApp iOS Home Screen badge'
  spec.license = { :type => 'Proprietary' }
  spec.author = 'Vensar'
  spec.homepage = 'https://github.com/VensarTeam/solar-app'
  spec.source = { :git => 'https://github.com/VensarTeam/solar-app.git' }
  spec.platform = :ios, '16.4'
  spec.swift_version = '5.9'
  spec.static_framework = true
  spec.source_files = '*.swift'
  spec.dependency 'ExpoModulesCore'
end
