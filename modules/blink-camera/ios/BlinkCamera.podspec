Pod::Spec.new do |s|
  s.name           = 'BlinkCamera'
  s.version        = '1.0.0'
  s.summary        = 'Front camera preview and blink capture'
  s.description    = 'On-device eye state detection for the Solar sign-in camera.'
  s.license        = { :type => 'MIT' }
  s.author         = 'Vensar Solar'
  s.homepage       = 'https://solar-energy.vensar.in'
  s.platform       = :ios, '16.4'
  s.source         = { :git => '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks     = 'AVFoundation', 'Vision', 'CoreImage'
  s.source_files   = '**/*.swift'
  s.swift_version  = '5.9'
end
